import express from "express";
import { 
    createTest, 
    updateTest, 
    addQuestions, 
    getTestById, 
    getAllTests,
    assignUsers, 
    publishTest,
    publishResults,
    deleteTest,
    getAssignedTestsForUser,
    submitAssignmentResult,
    evaluateAndSubmitAssignment,
    markAssignmentStarted,
    getLiveProgressForTest,
    getAssignmentResult,
    cancelTest
} from "./test.controller.js";

const router = express.Router();

router.post("/", createTest);
router.get("/", getAllTests);
router.get("/assigned/:userId", getAssignedTestsForUser);
router.get("/:id/live-progress", getLiveProgressForTest);
router.get("/:id", getTestById);
router.put("/:id", updateTest);
router.post("/:id/questions", addQuestions);
router.post("/:id/assign", assignUsers);
router.put("/:id/publish", publishTest);
router.put("/:id/publish-results", publishResults);
router.put("/:id/cancel", cancelTest);
router.delete("/:id", deleteTest);
router.put("/assignments/:assignmentId/start", markAssignmentStarted);
router.put("/assignments/:assignmentId/result", submitAssignmentResult);
router.put("/assignments/:assignmentId/evaluate-submit", evaluateAndSubmitAssignment);
router.get("/assignments/:assignmentId/result", getAssignmentResult);

export default router;
