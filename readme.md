# AI-Powered Online Assessment Platform

## 🎯 Objective
A scalable platform where users can take coding/MCQ tests and receive instant evaluation with AI-driven feedback.

---

## 🛠️ Technology Stack
- **Frontend**: React.js (Vite), React Router DOM, Axios, Lucide React, Premium Vanilla CSS (Glassmorphism design)
- **Backend**: Node.js, Express.js
- **Database & ORM**: MySQL via Prisma ORM
- **Authentication**: JWT (JSON Web Tokens) & Bcrypt (Password Hashing)

---

## 🚀 Features Implemented (Till Now)

### 1. Backend API & Database Setup
- **Server:** Express.js set up with CORS enabled to accept frontend requests.
- **Database:** Prisma connected to MySQL.
- **Schema:** Defined the core `User` model with `ADMIN` and `USER` roles.

### 2. Authentication & Authorization
- **Login API (`/api/auth/login`)**: Secure endpoint checking hashed passwords and returning encoded JWT tokens.
- **Role-based Authentication**: Logic to separate `ADMIN` actions from standard `USER` actions.

### 3. Administrator Capabilities
- **Single User Creation (`/api/users`)**: 
  - Admin can manually create new students.
  - The system automatically assigns the default static password: `Password123` and securely hashes it via bcrypt before storing it in the database.
- **Bulk CSV Upload (`/api/users/bulk`)**: 
  - Admins can upload a `.csv` file containing names and emails.
  - The `multer` and `csv-parser` middleware loops through the file, creating users in bulk with automated passwords while checking for duplicate emails.

### 4. Frontend Application
- **Protected Routing:** A robust `ProtectedRoute` component to intercept and block unauthorized access to dashboard variants.
- **Login Portal:** A sleek glass-paneled login form connecting to the backend auth endpoint.
- **Admin Dashboard:**
  - Complete with an active "Create User" form that performs API calls directly to the backend.
  - Success alerts display the exact user details upon creation.
- **Student Assessment Portal:**
  - Premium dashboard interface with mock-up entry cards representing "Take MCQ Test" and "Coding Assessment".
  - Data placeholders for "Total Tests Completed", "Average Score", and "Pending AI Reviews".

---

## 📂 Quick Start Guide

### 1. Start the Backend
```bash
cd backend
npm install
npm run dev
# Server runs on http://localhost:5000
```

### 2. Start the Frontend
```bash
cd frontend
npm install
npm run dev
# Vite runs on http://localhost:5173
```

---

## 🔥 Next Steps
- Build out the `Test` database schemas in Prisma (e.g., matching MCQ questions and Coding problems to specific tests).
- Implement the "Take Test" UI for students using CodeMirror (for the IDE) or similar.
- Integrate the AI Evaluation prompt logic via LLM (e.g., OpenAI or DeepSeek) to grade coding test submissions in real-time.
