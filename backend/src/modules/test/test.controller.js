import prisma from "../../config/prisma.js";
import redisConnection from "../../config/redis.js";

const getStartedAtKey = (assignmentId) => `assignment:${assignmentId}:startedAt`;
const getCompletedAtKey = (assignmentId) => `assignment:${assignmentId}:completedAt`;

// Endpoint to fetch all tests for the Test Management dashboard
export const getAllTests = async (req, res) => {
  try {
    const tests = await prisma.test.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: { questions: true, assignments: true }
        }
      }
    });

    const now = new Date();
    const enrichedTests = tests.map(test => {
      let isExpired = false;
      if (test.endDate && now > new Date(test.endDate)) {
        isExpired = true;
      }
      return { ...test, isExpired };
    });

    res.status(200).json({ tests: enrichedTests });
  } catch (error) {
    console.error("Get All Tests Error:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// Endpoint for creating the initial config of a Test
export const createTest = async (req, res) => {
  try {
    const { 
      title, description, testType, difficulty, tags, 
      startDate, endDate, duration, timeWindow,
      totalMarks, totalQuestions,
      tabSwitchingPolicy, webcamProctoring, microphoneProctoring, screenSharing, shuffleQuestions, autoSubmit, negativeMarking, maxAttempts 
    } = req.body;

    if (!title) {
      return res.status(400).json({ message: "Test Title is required." });
    }

    const test = await prisma.test.create({
      data: {
        title,
        description,
        testType: testType || 'MCQ',
        difficulty: difficulty || 'EASY',
        tags,
        totalMarks: totalMarks ? parseInt(totalMarks) : null,
        totalQuestions: totalQuestions ? parseInt(totalQuestions) : null,
        startDate: startDate ? new Date(startDate) : null,
        endDate: endDate ? new Date(endDate) : null,
        duration: duration ? parseInt(duration) : null,
        timeWindow,
        tabSwitchingPolicy: tabSwitchingPolicy || 'ALLOWED',
        webcamProctoring: !!webcamProctoring,
        microphoneProctoring: !!microphoneProctoring,
        screenSharing: !!screenSharing,
        shuffleQuestions: !!shuffleQuestions,
        autoSubmit: autoSubmit !== undefined ? autoSubmit : true,
        negativeMarking: !!negativeMarking,
        maxAttempts: maxAttempts ? parseInt(maxAttempts) : 1,
        status: 'DRAFT'
      }
    });

    res.status(201).json({ message: "Test created successfully", test });
  } catch (error) {
    console.error("Create Test Config Error:", error);
    res.status(500).json({ message: "Internal server error", error: error.message });
  }
};

// Endpoint to edit a Draft Test
export const updateTest = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = { ...req.body };

    if (Object.prototype.hasOwnProperty.call(updateData, 'startDate')) {
      updateData.startDate = updateData.startDate ? new Date(updateData.startDate) : null;
    }
    if (Object.prototype.hasOwnProperty.call(updateData, 'endDate')) {
      updateData.endDate = updateData.endDate ? new Date(updateData.endDate) : null;
    }

    if (Object.prototype.hasOwnProperty.call(updateData, 'totalMarks')) {
      updateData.totalMarks = updateData.totalMarks ? parseInt(updateData.totalMarks, 10) : null;
    }
    if (Object.prototype.hasOwnProperty.call(updateData, 'totalQuestions')) {
      updateData.totalQuestions = updateData.totalQuestions ? parseInt(updateData.totalQuestions, 10) : null;
    }
    if (Object.prototype.hasOwnProperty.call(updateData, 'duration')) {
      updateData.duration = updateData.duration ? parseInt(updateData.duration, 10) : null;
    }

    const updatedTest = await prisma.test.update({
      where: { id: Number(id) },
      data: updateData
    });

    res.status(200).json({ message: "Test updated", test: updatedTest });
  } catch (error) {
    console.error("Update Test Config Error:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// Get a single test by ID
export const getTestById = async (req, res) => {
  try {
    const { id } = req.params;
    const test = await prisma.test.findUnique({
      where: { id: Number(id) },
      include: {
        questions: true,
        assignments: {
          include: {
            user: { select: { id: true, name: true, email: true } },
            events: true
          }
        }
      }
    });

    if (!test) {
      return res.status(404).json({ message: "Test not found." });
    }

    res.status(200).json(test);
  } catch (error) {
    console.error("Get Test Error:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// Endpoint to replace Questions for a test (deletes old, creates new ones for simplicity in wizard)
export const addQuestions = async (req, res) => {
  try {
    const { id } = req.params;
    const { questions } = req.body; // Array of question objects

    if (!questions || !Array.isArray(questions)) {
      return res.status(400).json({ message: "Array of questions is required." });
    }

    // Prepare questions for insertion
    const data = questions.map((q) => ({
      testId: Number(id),
      type: q.type,
      marks: q.marks ? parseFloat(q.marks) : 1,
      negativeMarks: q.negativeMarks ? parseFloat(q.negativeMarks) : 0,
      
      questionText: q.questionText,
      options: q.options ? JSON.stringify(q.options) : null,
      correctAnswer: q.correctAnswer,

      problemStatement: q.problemStatement,
      inputFormat: q.inputFormat,
      outputFormat: q.outputFormat,
      constraints: q.constraints,
      sampleTestCases: q.sampleTestCases ? (typeof q.sampleTestCases === 'string' ? q.sampleTestCases : JSON.stringify(q.sampleTestCases)) : null,
      hiddenTestCases: q.hiddenTestCases ? (typeof q.hiddenTestCases === 'string' ? q.hiddenTestCases : JSON.stringify(q.hiddenTestCases)) : null,
      supportedLangs: q.supportedLangs ? (typeof q.supportedLangs === 'string' ? q.supportedLangs : JSON.stringify(q.supportedLangs)) : null,
      timeLimit: q.timeLimit ? parseFloat(q.timeLimit) : null,
      memoryLimit: q.memoryLimit ? parseInt(q.memoryLimit) : null,
    }));

    // Calculate totals
    const totalQuestions = data.length;
    const totalMarks = data.reduce((sum, q) => sum + q.marks, 0);

    // For wizard approach: clear old ones and insert new ones
    // Also update the Test model's totalMarks and totalQuestions dynamically
    await prisma.$transaction([
      prisma.question.deleteMany({ where: { testId: Number(id) } }),
      prisma.question.createMany({ data }),
      prisma.test.update({
          where: { id: Number(id) },
          data: { totalQuestions, totalMarks }
      })
    ]);

    res.status(201).json({ message: `${data.length} Questions saved effectively.` });
  } catch (error) {
    console.error("Add Questions Error:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// Endpoint to assign users to test
export const assignUsers = async (req, res) => {
  try {
    const { id } = req.params;
    const { userIds } = req.body; // Array of user ids

    if (!userIds || !Array.isArray(userIds)) {
      return res.status(400).json({ message: "Array of userIds is required." });
    }

    // Find existing assignments
    const existingAssignments = await prisma.testAssignment.findMany({
      where: { testId: Number(id) }
    });
    const existingUserIds = existingAssignments.map(a => a.userId);

    // Users to add
    const usersToAdd = userIds.filter(uid => !existingUserIds.includes(uid));
    
    // Users to remove
    const usersToRemove = existingUserIds.filter(uid => !userIds.includes(uid));

    await prisma.$transaction([
      prisma.testAssignment.deleteMany({
        where: { testId: Number(id), userId: { in: usersToRemove } }
      }),
      prisma.testAssignment.createMany({
        data: usersToAdd.map(userId => ({ testId: Number(id), userId }))
      })
    ]);

    res.status(200).json({ message: "Users assigned successfully." });
  } catch (error) {
    console.error("Assign Users Error:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// Endpoint to publish test
export const publishTest = async (req, res) => {
  try {
    const { id } = req.params;
    const { overrideSchedule = false } = req.body || {};

    const updateData = {
      status: 'PUBLISHED'
    };

    if (overrideSchedule) {
      // Force immediate live mode by clearing schedule gates.
      updateData.startDate = null;
      updateData.endDate = null;
    }
    
    const test = await prisma.test.update({
      where: { id: Number(id) },
      data: updateData
    });

    const message = overrideSchedule
      ? "Test published immediately. Scheduled time was overridden."
      : "Test published successfully";

    res.status(200).json({ message, test });
  } catch (error) {
    console.error("Publish Test Error:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// Endpoint to publish results
export const publishResults = async (req, res) => {
  try {
    const { id } = req.params;

    const test = await prisma.test.update({
      where: { id: Number(id) },
      data: { resultsPublished: true }
    });

    res.status(200).json({ message: "Test results published successfully", test });
  } catch (error) {
    console.error("Publish Results Error:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const deleteTest = async (req, res) => {
  const { id } = req.params;
  try {
      await prisma.$transaction([
          prisma.testAssignment.deleteMany({ where: { testId: Number(id) } }),
          prisma.question.deleteMany({ where: { testId: Number(id) } }),
          prisma.test.delete({ where: { id: Number(id) } })
      ]);
      res.status(200).json({ message: "Test successfully deleted" });
  } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to delete test" });
  }
};

export const getAssignedTestsForUser = async (req, res) => {
  try {
    const userId = Number(req.params.userId);
    if (!userId) {
      return res.status(400).json({ message: "Valid userId is required." });
    }

    const assignments = await prisma.testAssignment.findMany({
      where: {
        userId,
        test: { status: 'PUBLISHED' }
      },
      orderBy: { createdAt: 'desc' },
      include: {
        test: {
          include: {
            _count: { select: { questions: true } }
          }
        }
      }
    });

    const now = new Date();

    const enriched = assignments.map((a) => {
      const { startDate, endDate } = a.test;
      let scheduleStatus;

      if (startDate && now < new Date(startDate)) {
        // Test hasn't opened yet
        scheduleStatus = 'UPCOMING';
      } else if (endDate && now > new Date(endDate)) {
        // Test window has closed
        scheduleStatus = 'OVER';
      } else {
        // Either no schedule (IMMEDIATE) or within window
        scheduleStatus = 'LIVE';
      }

      return { ...a, scheduleStatus };
    });

    res.status(200).json({ assignments: enriched });
  } catch (error) {
    console.error("Get Assigned Tests Error:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const markAssignmentStarted = async (req, res) => {
  try {
    const assignmentId = Number(req.params.assignmentId);

    if (!assignmentId) {
      return res.status(400).json({ message: "Valid assignmentId is required." });
    }

    const assignment = await prisma.testAssignment.findUnique({
      where: { id: assignmentId },
      select: { 
        id: true, status: true,
        test: { select: { startDate: true, endDate: true } }
      }
    });

    if (!assignment) {
      return res.status(404).json({ message: "Assignment not found." });
    }

    if (assignment.status === 'COMPLETED') {
      return res.status(200).json({ message: "Assignment already completed." });
    }

    const now = new Date();
    if (assignment.test?.startDate && now < new Date(assignment.test.startDate)) {
      return res.status(403).json({ message: "Test has not started yet. Please wait until the scheduled time." });
    }
    if (assignment.test?.endDate && now > new Date(assignment.test.endDate)) {
      return res.status(403).json({ message: "Test window has already closed. You cannot start the assignment." });
    }

    const existingStartedAt = await redisConnection.get(getStartedAtKey(assignmentId));
    if (!existingStartedAt) {
      await redisConnection.set(getStartedAtKey(assignmentId), new Date().toISOString());
    }

    return res.status(200).json({ message: "Assignment marked as started." });
  } catch (error) {
    console.error("Mark Assignment Started Error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

export const getLiveProgressForTest = async (req, res) => {
  try {
    const testId = Number(req.params.id);
    if (!testId) {
      return res.status(400).json({ message: "Valid test id is required." });
    }

    const test = await prisma.test.findUnique({ where: { id: testId }, select: { endDate: true } });
    if (test?.endDate && new Date() > new Date(test.endDate)) {
        await prisma.testAssignment.updateMany({
            where: {
                testId,
                status: 'ACTIVE'
            },
            data: {
                status: 'COMPLETED',
                submissionNote: 'ABRUPTLY_CLOSED_WITHOUT_SUBMITTING'
            }
        });
    }

    const assignments = await prisma.testAssignment.findMany({
      where: { testId },
      orderBy: { createdAt: 'asc' },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          }
        }
      }
    });

    const enrichedAssignments = await Promise.all(assignments.map(async (assignment) => {
      const startedAt = await redisConnection.get(getStartedAtKey(assignment.id));
      const completedAt = await redisConnection.get(getCompletedAtKey(assignment.id));

      return {
        id: assignment.id,
        status: assignment.status,
        score: assignment.score,
        submissionNote: assignment.submissionNote,
        user: assignment.user,
        started: Boolean(startedAt || completedAt || assignment.status === 'COMPLETED'),
        completed: assignment.status === 'COMPLETED',
        startedAt: startedAt || completedAt || null,
        completedAt: completedAt || null,
      };
    }));

    const startedCount = enrichedAssignments.filter((a) => a.started).length;
    const completedCount = enrichedAssignments.filter((a) => a.completed).length;

    return res.status(200).json({
      summary: {
        totalAssigned: enrichedAssignments.length,
        startedCount,
        completedCount,
      },
      assignments: enrichedAssignments,
    });
  } catch (error) {
    console.error("Get Live Progress Error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

export const submitAssignmentResult = async (req, res) => {
  try {
    const assignmentId = Number(req.params.assignmentId);
    const { score, status } = req.body;

    if (!assignmentId) {
      return res.status(400).json({ message: "Valid assignmentId is required." });
    }

    const existing = await prisma.testAssignment.findUnique({
      where: { id: assignmentId },
      select: { id: true, status: true }
    });

    if (!existing) {
      return res.status(404).json({ message: "Assignment not found." });
    }

    if (existing.status === 'COMPLETED') {
      return res.status(409).json({ message: "Assignment is already completed and cannot be modified." });
    }

    const assignment = await prisma.testAssignment.update({
      where: { id: assignmentId },
      data: {
        score: score !== undefined && score !== null ? Number(score) : null,
        status: status || 'COMPLETED',
      }
    });

    if ((status || 'COMPLETED') === 'COMPLETED') {
      const nowIso = new Date().toISOString();
      await redisConnection.set(getCompletedAtKey(assignmentId), nowIso);
      const existingStartedAt = await redisConnection.get(getStartedAtKey(assignmentId));
      if (!existingStartedAt) {
        await redisConnection.set(getStartedAtKey(assignmentId), nowIso);
      }
    }

    res.status(200).json({ message: "Result saved successfully", assignment });
  } catch (error) {
    console.error("Submit Assignment Result Error:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const evaluateAndSubmitAssignment = async (req, res) => {
  try {
    const assignmentId = Number(req.params.assignmentId);
    const { mcqAnswers = {}, codingEvaluations = {} } = req.body || {};

    if (!assignmentId) {
      return res.status(400).json({ message: "Valid assignmentId is required." });
    }

    const assignment = await prisma.testAssignment.findUnique({
      where: { id: assignmentId },
      include: {
        test: {
          include: {
            questions: {
              select: {
                id: true,
                type: true,
                marks: true,
                correctAnswer: true,
              }
            }
          }
        }
      }
    });

    if (!assignment) {
      return res.status(404).json({ message: "Assignment not found." });
    }

    if (assignment.status === 'COMPLETED') {
      return res.status(409).json({ message: "Assignment is already completed." });
    }

    const questions = assignment.test?.questions || [];
    const totalMarks = Number(
      assignment.test?.totalMarks ?? questions.reduce((sum, q) => sum + Number(q.marks || 0), 0)
    );

    let mcqScore = 0;
    let codingScore = 0;
    const breakdown = [];

    for (const q of questions) {
      const marks = Number(q.marks || 0);
      if (q.type === 'MCQ') {
        const key = `m_${q.id}`;
        const selected = mcqAnswers[key];
        const selectedOption = selected === undefined || selected === null ? null : String(Number(selected) + 1);
        const correct = q.correctAnswer ? String(q.correctAnswer) : null;
        const obtained = selectedOption && correct && selectedOption === correct ? marks : 0;
        mcqScore += obtained;
        breakdown.push({ questionId: q.id, type: q.type, marks, obtained });
      } else if (q.type === 'CODING') {
        const key = `c_${q.id}`;
        const evalData = codingEvaluations[key] || {};
        const passed = Number(evalData.passedCases || 0);
        const total = Number(evalData.totalCases || 0);
        const ratio = total > 0 ? Math.max(0, Math.min(1, passed / total)) : 0;
        const obtained = Number((marks * ratio).toFixed(2));
        codingScore += obtained;
        breakdown.push({ questionId: q.id, type: q.type, marks, obtained, passed, total });
      }
    }

    const score = Number((mcqScore + codingScore).toFixed(2));
    const percentage = totalMarks > 0 ? Number(((score / totalMarks) * 100).toFixed(2)) : 0;

    const updated = await prisma.testAssignment.update({
      where: { id: assignmentId },
      data: {
        status: 'COMPLETED',
        score,
        breakdown: JSON.stringify(breakdown),
      }
    });


    const nowIso = new Date().toISOString();
    await redisConnection.set(getCompletedAtKey(assignmentId), nowIso);
    const existingStartedAt = await redisConnection.get(getStartedAtKey(assignmentId));
    if (!existingStartedAt) {
      await redisConnection.set(getStartedAtKey(assignmentId), nowIso);
    }

    return res.status(200).json({
      message: "Assignment evaluated and submitted successfully.",
      assignment: updated,
      analytics: {
        totalMarks,
        score,
        percentage,
        mcqScore: Number(mcqScore.toFixed(2)),
        codingScore: Number(codingScore.toFixed(2)),
        breakdown,
      }
    });
  } catch (error) {
    console.error("Evaluate Assignment Error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

// Endpoint to fetch a single assignment's full result details (for result report page)
export const getAssignmentResult = async (req, res) => {
  try {
    const assignmentId = Number(req.params.assignmentId);
    if (!assignmentId) {
      return res.status(400).json({ message: "Valid assignmentId is required." });
    }

    const assignment = await prisma.testAssignment.findUnique({
      where: { id: assignmentId },
      include: {
        events: { orderBy: { timestamp: 'desc' } },
        user: { select: { id: true, name: true, email: true } },
        test: {
          include: {
            questions: true,
            _count: { select: { questions: true } }
          }
        }
      }
    });

    const startedAt = await redisConnection.get(getStartedAtKey(assignmentId));
    const completedAt = await redisConnection.get(getCompletedAtKey(assignmentId));

    if (!assignment) {
      return res.status(404).json({ message: "Assignment not found." });
    }

    const questions = assignment.test?.questions || [];
    const totalMarks = Number(
      assignment.test?.totalMarks ?? questions.reduce((sum, q) => sum + Number(q.marks || 0), 0)
    );
    const score = assignment.score ?? null;
    let parsedBreakdown = [];
    if (assignment.breakdown) {
      try {
        parsedBreakdown = JSON.parse(assignment.breakdown);
      } catch (e) {
        console.error("Failed to parse breakdown JSON", e);
      }
    }
    const percentage = (score !== null && totalMarks > 0)
      ? Number(((score / totalMarks) * 100).toFixed(2))
      : null;

    return res.status(200).json({
      assignment: {
        id: assignment.id,
        status: assignment.status,
        score,
        percentage,
        startedAt,
        completedAt,
        totalMarks,
        breakdown: parsedBreakdown,
        submissionNote: assignment.submissionNote,
        events: assignment.events,
        user: assignment.user,
        test: {
          id: assignment.test.id,
          title: assignment.test.title,
          description: assignment.test.description,
          testType: assignment.test.testType,
          duration: assignment.test.duration,
          startDate: assignment.test.startDate,
          endDate: assignment.test.endDate,
          totalQuestions: assignment.test._count.questions,
          questions: questions.map((q) => ({
            id: q.id,
            type: q.type,
            marks: q.marks,
            questionText: q.questionText,
            problemStatement: q.problemStatement,
          }))
        }
      }
    });
  } catch (error) {
    console.error("Get Assignment Result Error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

// Endpoint to cancel a test
export const cancelTest = async (req, res) => {
  try {
    const { id } = req.params;

    const test = await prisma.test.update({
      where: { id: Number(id) },
      data: { status: 'CANCELLED' }
    });

    res.status(200).json({ message: "Test cancelled successfully", test });
  } catch (error) {
    console.error("Cancel Test Error:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};
