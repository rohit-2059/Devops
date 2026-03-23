import express from "express";
import multer from "multer";
import { createUser, bulkCreateUsers } from "./user.controller.js";

const router = express.Router();
const upload = multer({ dest: "uploads/" });

router.post("/", createUser);
router.post("/bulk", upload.single("file"), bulkCreateUsers);

export default router;
