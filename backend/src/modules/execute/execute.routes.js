import express from "express";
import { submitCode, getJobStatus } from "./execute.controller.js";

const router = express.Router();

// POST /api/execute — submit code, returns { jobId }
router.post("/", submitCode);

// GET /api/execute/:jobId/status — poll job result
router.get("/:jobId/status", getJobStatus);

export default router;
