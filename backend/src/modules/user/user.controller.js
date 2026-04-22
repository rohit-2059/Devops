import prisma from "../../config/prisma.js";
import bcrypt from "bcrypt";
import csv from "csv-parser";
import fs from "fs";

// Helper for generating default password
const generateRandomPassword = () => {
  return "Password123"; // Static default password
};

export const getAllUsers = async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      where: { role: "USER" },
      select: { id: true, name: true, email: true }
    });
    res.status(200).json({ users });
  } catch (error) {
    console.error("Get All Users Error:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const createUser = async (req, res) => {
  try {
    const { name, email } = req.body;

    if (!name || !email) {
      return res.status(400).json({ message: "Name and email are required" });
    }

    const existingUser = await prisma.user.findUnique({
      where: { email }
    });

    if (existingUser) {
      return res.status(400).json({ message: "User with this email already exists" });
    }

    const rawPassword = generateRandomPassword();
    const hashedPassword = await bcrypt.hash(rawPassword, 10);

    const newUser = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        role: "USER"
      }
    });

    res.status(201).json({
      message: "User created successfully",
      user: {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role
      },
      generatedPassword: rawPassword // Admin needs this to give to the user
    });
  } catch (error) {
    console.error("Create User Error:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const bulkCreateUsers = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "CSV file is required" });
    }

    const results = [];
    const errors = [];

    fs.createReadStream(req.file.path)
      .pipe(csv())
      .on("data", (data) => results.push(data))
      .on("end", async () => {
        const createdUsers = [];

        for (const row of results) {
          const { name, email } = row;
          
          if (!name || !email) {
            errors.push({ email, message: "Missing Name or Email" });
            continue;
          }

          try {
            const existingUser = await prisma.user.findUnique({ where: { email } });
            if (existingUser) {
              errors.push({ email, message: "Email already exists" });
              continue;
            }

            const rawPassword = generateRandomPassword();
            const hashedPassword = await bcrypt.hash(rawPassword, 10);

            const newUser = await prisma.user.create({
              data: {
                name,
                email,
                password: hashedPassword,
                role: "USER"
              }
            });

            createdUsers.push({
              id: newUser.id,
              name: newUser.name,
              email: newUser.email,
              generatedPassword: rawPassword
            });
          } catch (err) {
            errors.push({ email, message: err.message });
          }
        }

        // Clean up the uploaded file
        fs.unlinkSync(req.file.path);

        res.status(201).json({
          message: "Bulk upload processed",
          createdUsers,
          errors
        });
      });
  } catch (error) {
    console.error("Bulk Upload Error:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};
