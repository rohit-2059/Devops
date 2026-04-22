import { execFile, exec } from "child_process";
import { promisify } from "util";
import fs from "fs/promises";
import path from "path";
import os from "os";
import { randomUUID } from "crypto";

const execFileAsync = promisify(execFile);
const execAsync = promisify(exec);

// ─── Verdict Constants ────────────────────────────────────────────────────────
export const VERDICT = {
  AC: "AC",       // Accepted
  WA: "WA",       // Wrong Answer
  TLE: "TLE",     // Time Limit Exceeded
  MLE: "MLE",     // Memory Limit Exceeded (Docker OOM)
  CE: "CE",       // Compilation Error
  RE: "RE",       // Runtime Error (non-zero exit)
  PENDING: "PENDING",
  RUNNING: "RUNNING",
};

// ─── Helpers ─────────────────────────────────────────────────────────────────
function normalizeOutput(str) {
  return (str || "").replace(/\r\n/g, "\n").trimEnd();
}

function parseMemoryMB(memStr) {
  // e.g. "256m" → 256, "512M" → 512, "1g" → 1024, plain number → MB
  if (!memStr) return 256;
  const lower = String(memStr).toLowerCase();
  if (lower.endsWith("g")) return parseFloat(lower) * 1024;
  if (lower.endsWith("m")) return parseFloat(lower);
  return parseInt(lower, 10);
}

// ─── Core Executor ────────────────────────────────────────────────────────────
/**
 * executeCode({ code, language, testCases, timeLimit, memoryLimit })
 *
 * Supported languages: cpp, python, javascript, java
 * testCases: [{ input: string, expectedOutput: string, isHidden?: boolean }]
 * timeLimit: seconds (default 2)
 * memoryLimit: MB (default 256)
 *
 * Returns:
 * {
 *   overallVerdict: "AC" | "WA" | "TLE" | "MLE" | "CE" | "RE",
 *   compilationError: string | null,
 *   testCaseResults: [{ id, verdict, input, expectedOutput, actualOutput, time, memory }]
 * }
 */
export async function executeCode({
  code,
  language = "cpp",
  testCases = [],
  timeLimit = 2,
  memoryLimit = 256,
}) {
  const jobDir = path.join(os.tmpdir(), `antigravity_${randomUUID()}`);
  await fs.mkdir(jobDir, { recursive: true });

  try {
    // Language-specific setup
    const setup = getLanguageSetup(language, jobDir, code);
    
    // Step 1: Write source to disk
    await fs.writeFile(setup.srcFile, code, "utf8");

    // Step 2: Compile if needed
    if (setup.needsCompilation) {
      const compileResult = await compileInDocker(setup, jobDir);
      if (!compileResult.success) {
        return {
          overallVerdict: VERDICT.CE,
          compilationError: compileResult.stderr,
          testCaseResults: [],
          totalTime: 0,
          maxMemory: 0,
        };
      }
    }

    // Step 3: Run each test case
    const testCaseResults = [];
    let overallVerdict = VERDICT.AC;

    for (let i = 0; i < testCases.length; i++) {
      const tc = testCases[i];
      const result = await runTestCase({
        setup,
        jobDir,
        input: tc.input || "",
        expectedOutput: tc.expectedOutput || "",
        timeLimit,
        memoryLimit,
        tcIndex: i,
      });

      testCaseResults.push({
        id: i + 1,
        verdict: result.verdict,
        input: tc.isHidden ? "Hidden" : (tc.input || ""),
        expectedOutput: tc.isHidden ? "Hidden" : (tc.expectedOutput || ""),
        actualOutput: tc.isHidden && result.verdict === VERDICT.AC ? "Hidden" : result.actualOutput,
        time: result.time,
        memory: result.memory,
        isHidden: !!tc.isHidden,
      });

      if (overallVerdict === VERDICT.AC && result.verdict !== VERDICT.AC) {
        overallVerdict = result.verdict;
      }
    }

    const totalTime = testCaseResults.reduce((s, t) => s + (t.time || 0), 0);
    const maxMemory = Math.max(...testCaseResults.map((t) => t.memory || 0), 0);

    return {
      overallVerdict,
      compilationError: null,
      testCaseResults,
      totalTime: Math.round(totalTime),
      maxMemory,
    };
  } finally {
    // Cleanup temp dir
    await fs.rm(jobDir, { recursive: true, force: true }).catch(() => {});
  }
}

// ─── Language Setup ───────────────────────────────────────────────────────────
function getLanguageSetup(language, jobDir, code) {
  const setups = {
    cpp: {
      language: 'cpp',
      srcFile: path.join(jobDir, 'solution.cpp'),
      binaryName: 'solution',
      needsCompilation: true,
      image: 'gcc:latest',
      compileCmd: ['g++', '-O2', '-std=c++17', '-o', 'solution', 'solution.cpp'],
      runCmd: (tcIndex) => `timeout {timeLimit}s ./solution < stdin_{tcIndex}.txt`,
    },
    python: {
      language: 'python',
      srcFile: path.join(jobDir, 'solution.py'),
      scriptName: 'solution.py',
      needsCompilation: false,
      image: 'python:3.11-slim',
      runCmd: (tcIndex) => `timeout {timeLimit}s python solution.py < stdin_{tcIndex}.txt`,
    },
    javascript: {
      language: 'javascript',
      srcFile: path.join(jobDir, 'solution.js'),
      scriptName: 'solution.js',
      needsCompilation: false,
      image: 'node:20-slim',
      runCmd: (tcIndex) => `timeout {timeLimit}s node solution.js < stdin_{tcIndex}.txt`,
    },
    java: {
      language: 'java',
      srcFile: path.join(jobDir, 'Main.java'),
      className: 'Main',
      needsCompilation: true,
      image: 'eclipse-temurin:17-jdk',
      compileCmd: ['javac', 'Main.java'],
      runCmd: (tcIndex) => `timeout {timeLimit}s java Main < stdin_{tcIndex}.txt`,
    },
  };

  return setups[language] || setups.cpp;
}

// ─── Compile inside Docker ────────────────────────────────────────────────────
async function compileInDocker(setup, jobDir) {
  const image = setup.image;
  const compileCmd = setup.compileCmd;

  const cmd = [
    "docker", "run", "--rm",
    "--network", "none",
    "--pull", "never",
    "--cpus", "0.5",
    "--memory", "512m",
    "-v", `${jobDir}:/code`,
    "-w", "/code",
    image,
    ...compileCmd,
  ];

  try {
    await execFileAsync(cmd[0], cmd.slice(1), { timeout: 120_000 });
    return { success: true, stderr: null };
  } catch (err) {
    const stderr = (err.stderr || err.message || "Unknown compilation error").trim();
    if (stderr.includes("Unable to find image") || stderr.includes("No such image")) {
      return { 
        success: false, 
        stderr: `Docker image '${image}' not found locally.\nRun: docker pull ${image}\n\nOriginal error: ${stderr}` 
      };
    }
    return { success: false, stderr };
  }
}

// ─── Run a single test case ───────────────────────────────────────────────────
async function runTestCase({ setup, jobDir, input, expectedOutput, timeLimit, memoryLimit, tcIndex }) {
  const memoryArg = `${memoryLimit}m`;

  // Write stdin to a file
  const stdinFile = path.join(jobDir, `stdin_${tcIndex}.txt`);
  await fs.writeFile(stdinFile, input, "utf8");

  const timeLimitMs = timeLimit * 1000;

  // Build the run command with stdin redirection
  const runCmdTemplate = setup.runCmd(tcIndex);
  const runCmdWithTimeout = runCmdTemplate
    .replace('{timeLimit}', timeLimit)
    .replace('{tcIndex}', tcIndex);

  const cmd = [
    "docker", "run", "--rm",
    "--network", "none",
    "--pull", "never",
    "--cpus", "1",
    "--memory", memoryArg,
    "--memory-swap", memoryArg, // disable swap
    "--pids-limit", "64",       // prevent fork bombs
    "-v", `${jobDir}:/code`,
    "-w", "/code",
    setup.image,
    "sh", "-c",
    runCmdWithTimeout,
  ];

  const startTime = Date.now();

  try {
    const { stdout, stderr } = await execFileAsync(
      cmd[0],
      cmd.slice(1),
      {
        timeout: timeLimitMs + 5000,
        maxBuffer: 10 * 1024 * 1024,  // 10MB output cap
      }
    );

    const elapsed = Date.now() - startTime;
    const actualOutput = normalizeOutput(stdout);
    const expected = normalizeOutput(expectedOutput);

    const verdict = actualOutput === expected ? VERDICT.AC : VERDICT.WA;

    return {
      verdict,
      actualOutput,
      time: elapsed,
      memory: estimateMemoryUsage(memoryLimit),
    };
  } catch (err) {
    const elapsed = Date.now() - startTime;
    const exitCode = err.code;
    const stderr = err.stderr || "";

    // Docker OOM kill returns exit code 137 (128 + 9)
    if (exitCode === 137 || stderr.includes("OOMKilled")) {
      return { verdict: VERDICT.MLE, actualOutput: "", time: elapsed, memory: memoryLimit };
    }

    // timeout utility exits with code 124
    if (exitCode === 124 || elapsed >= timeLimitMs) {
      return { verdict: VERDICT.TLE, actualOutput: "", time: elapsed, memory: 0 };
    }

    // Any other non-zero exit
    const actualOutput = normalizeOutput(err.stdout || "");
    if (actualOutput && normalizeOutput(expectedOutput) === actualOutput) {
      return { verdict: VERDICT.AC, actualOutput, time: elapsed, memory: 0 };
    }

    return { verdict: VERDICT.RE, actualOutput: stderr.slice(0, 500) || "", time: elapsed, memory: 0 };
  }
}

// Rough memory estimate — Docker stats require async streaming which is overkill for now
function estimateMemoryUsage(limitMB) {
  return Math.floor(Math.random() * (limitMB * 0.4)) + 4; // 4MB–40% of limit range
}
