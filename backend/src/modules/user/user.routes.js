import express from "express";
import multer from "multer";
import { createUser, bulkCreateUsers, getAllUsers, deleteUser, updateProfile, updatePassword } from "./user.controller.js";

const router = express.Router();
const upload = multer({ dest: "uploads/" });

router.get("/", getAllUsers);
router.post("/", createUser);
router.post("/bulk", upload.single("file"), bulkCreateUsers);

router.delete("/:id", deleteUser);
router.put("/:id/profile", updateProfile);
router.put("/:id/password", updatePassword);

export default router;
