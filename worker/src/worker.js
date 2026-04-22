import "dotenv/config";
import { Worker } from "bullmq";
import IORedis from "ioredis";
import { executeCode } from "./executor.js";

const connection = new IORedis({
  host: process.env.REDIS_HOST || "localhost",
  port: parseInt(process.env.REDIS_PORT || "6379"),
  maxRetriesPerRequest: null, // required by BullMQ
});

const QUEUE_NAME = "code-execution";
const CONCURRENCY = parseInt(process.env.WORKER_CONCURRENCY || "4");

console.log(`🚀 Antigravity Code Execution Worker starting...`);
console.log(`   Queue  : ${QUEUE_NAME}`);
console.log(`   Redis  : ${process.env.REDIS_HOST || "localhost"}:${process.env.REDIS_PORT || 6379}`);
console.log(`   Workers: ${CONCURRENCY} concurrent slots`);

const worker = new Worker(
  QUEUE_NAME,
  async (job) => {
    console.log(`\n📦 [Job ${job.id}] Processing — user: ${job.data.userId || "anon"}`);

    // Update job progress so the frontend can show "Running"
    await job.updateProgress({ status: "RUNNING" });

    try {
      const result = await executeCode(job.data);
      console.log(`✅ [Job ${job.id}] Done — verdict: ${result.overallVerdict}`);
      return result;
    } catch (err) {
      console.error(`❌ [Job ${job.id}] Executor crash:`, err.message);
      throw err; // BullMQ will mark it as failed → retried up to maxRetries
    }
  },
  {
    connection,
    concurrency: CONCURRENCY,
    limiter: {
      max: 20,       // max 20 jobs per 10 seconds globally
      duration: 10000,
    },
  }
);

worker.on("completed", (job, result) => {
  console.log(`🎉 [Job ${job.id}] Completed — ${result.overallVerdict}`);
});

worker.on("failed", (job, err) => {
  console.error(`💀 [Job ${job?.id}] Failed — ${err.message}`);
});

worker.on("error", (err) => {
  console.error("Worker error:", err);
});

// Graceful shutdown
const shutdown = async () => {
  console.log("\n🛑 Shutting down worker gracefully...");
  await worker.close();
  connection.disconnect();
  process.exit(0);
};

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
