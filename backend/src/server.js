import express from "express";
import cors from "cors";
import authRoutes from "./modules/auth/auth.routes.js";
import userRoutes from "./modules/user/user.routes.js";
import testRoutes from "./modules/test/test.routes.js";
import executeRoutes from "./modules/execute/execute.routes.js";
import http from 'http';
import { initSocket } from './socket.js';

const app = express();
const server = http.createServer(app);
initSocket(server);

app.use(cors());
app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/tests", testRoutes);
app.use("/api/execute", executeRoutes);

server.listen(5000, () => {
  console.log("Server running on port 5000");
  console.log("http://localhost:5000/");
});