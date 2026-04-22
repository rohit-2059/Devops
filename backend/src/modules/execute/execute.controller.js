import { Queue } from "bullmq";
import redis from "../../config/redis.js";
import { v4 as uuidv4 } from "uuid";
import prisma from "../../config/prisma.js";

const executionQueue = new Queue("code-execution", { connection: redis });

const parseCases = (raw, isHidden) => {
  if (!raw) return [];
  try {
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!Array.isArray(parsed)) return [];
    return parsed.map((tc) => ({
      input: tc?.input || "",
      expectedOutput: tc?.expectedOutput ?? tc?.output ?? "",
      isHidden,
    }));
  } catch {
    return [];
  }
};

/**
 * POST /api/execute
 * Body: { code, language, testCases, timeLimit, memoryLimit, questionId }
 * Returns: { jobId }
 */
export const submitCode = async (req, res) => {
  try {
    const {
      code,
      language = "cpp",
      testCases = [],
      timeLimit = 2,
      memoryLimit = 256,
      questionId,
      userId,
    } = req.body;

    if (!code || code.trim().length === 0) {
      return res.status(400).json({ message: "Code cannot be empty." });
    }

    if (!["cpp", "python", "javascript", "java"].includes(language)) {
      return res.status(400).json({ message: `Language '${language}' is not supported. Supported: cpp, python, javascript, java` });
    }

    if (code.length > 100_000) {
      return res.status(400).json({ message: "Code exceeds 100KB limit." });
    }

    let normalizedTestCases = (Array.isArray(testCases) ? testCases : []).map((tc) => ({
      input: tc?.input || "",
      expectedOutput: tc?.expectedOutput ?? tc?.output ?? "",
      isHidden: !!tc?.isHidden,
    }));

    if (questionId) {
      const question = await prisma.question.findUnique({
        where: { id: Number(String(questionId).replace(/^c_/, "")) },
        select: {
          id: true,
          type: true,
          sampleTestCases: true,
          hiddenTestCases: true,
        },
      });

      if (!question || question.type !== "CODING") {
        return res.status(404).json({ message: "Coding question not found for execution." });
      }

      const shownCases = parseCases(question.sampleTestCases, false);
      const hiddenCases = parseCases(question.hiddenTestCases, true);
      normalizedTestCases = [...shownCases, ...hiddenCases];
    }

    if (!normalizedTestCases.length) {
      return res.status(400).json({ message: "No test cases found for execution." });
    }

    // Enqueue the job
    const jobId = uuidv4();
    const job = await executionQueue.add(
      "execute",
      {
        code,
        language,
        testCases: normalizedTestCases,
        timeLimit: Math.min(Number(timeLimit) || 2, 10), // cap at 10s
        memoryLimit: Math.min(Number(memoryLimit) || 256, 512), // cap at 512MB
        questionId,
        userId,
        submittedAt: new Date().toISOString(),
      },
      {
        jobId,
        attempts: 2,
        backoff: { type: "fixed", delay: 2000 },
        removeOnComplete: { ttl: 3600 },  // keep result 1 hour
        removeOnFail: { ttl: 3600 },
      }
    );

    return res.status(202).json({
      message: "Code submitted successfully.",
      jobId: job.id,
      status: "PENDING",
    });
  } catch (err) {
    console.error("Submit Code Error:", err);
    return res.status(500).json({ message: "Failed to enqueue job.", error: err.message });
  }
};

/**
 * GET /api/execute/:jobId/status
 * Returns live job status + results when done
 */
export const getJobStatus = async (req, res) => {
  try {
    const { jobId } = req.params;

    const job = await executionQueue.getJob(jobId);

    if (!job) {
      return res.status(404).json({ message: "Job not found or expired." });
    }

    const state = await job.getState(); // waiting | active | completed | failed | delayed

    if (state === "waiting" || state === "delayed") {
      return res.json({ jobId, status: "PENDING", state });
    }

    if (state === "active") {
      const progress = job.progress || {};
      return res.json({ jobId, status: "RUNNING", state, progress });
    }

    if (state === "completed") {
      const result = job.returnvalue;
      const allCases = result?.testCaseResults || [];
      const shownCases = allCases.filter((tc) => !tc.isHidden);
      const hiddenCases = allCases.filter((tc) => tc.isHidden);
      const passed = allCases.filter((tc) => tc.verdict === "AC").length;
      const hiddenPassed = hiddenCases.filter((tc) => tc.verdict === "AC").length;

      return res.json({
        jobId,
        status: "DONE",
        state,
        result,
        analysis: {
          totalCases: allCases.length,
          passedCases: passed,
          shownCases: shownCases.length,
          hiddenCases: hiddenCases.length,
          hiddenPassed,
        },
      });
    }

    if (state === "failed") {
      return res.json({
        jobId,
        status: "FAILED",
        state,
        error: job.failedReason || "Execution failed",
      });
    }

    return res.json({ jobId, status: "UNKNOWN", state });
  } catch (err) {
    console.error("Get Job Status Error:", err);
    return res.status(500).json({ message: "Failed to fetch job status.", error: err.message });
  }
};
