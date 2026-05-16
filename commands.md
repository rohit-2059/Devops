# 🚀 Antigravity — Run Commands

Open **4 separate terminals** and run each command block in order.

---

## 🐳 Pre-requisites — Pull Docker Images

Before starting the worker, you must pre-pull the required Docker images for code execution:

```powershell
# For C++ support
docker pull gcc:latest

# For Python support
docker pull python:3.11-slim

# For JavaScript support
docker pull node:20-slim

# For Java support
docker pull eclipse-temurin:17-jdk
```

> These images are required because the worker uses `--pull=never` for security (no internet access during code execution).

---

## 🐳 Terminal 1 — Redis (Docker)

```powershell
# First time (create & start):
docker run -d -p 6379:6379 --name antigravity_redis redis:7-alpine

# If container already exists but is stopped:
docker start antigravity_redis



# Check it's running:
docker ps --filter name=antigravity_redis
```

> Runs on `localhost:6379`

---

## ⚙️ Terminal 2 — Worker

```powershell
cd C:\Users\rohit\OneDrive\Desktop\Devops\worker
npm install       # only needed first time
npm run dev
```

> Connects to Redis and processes code execution jobs

---

## 🔧 Terminal 3 — Backend

```powershell
cd C:\Users\rohit\OneDrive\Desktop\Devops\backend
npm install       # only needed first time
npm run dev
```

> API server runs on `http://localhost:5000`

---

## 🌐 Terminal 4 — Frontend

```powershell
cd C:\Users\rohit\OneDrive\Desktop\Devops\frontend
npm install       # only needed first time
npm run dev
```

> UI runs on `http://localhost:5173`

---

## 🔗 URLs

| Service   | URL                          |
|-----------|------------------------------|
| Frontend  | http://localhost:5173        |
| Backend   | http://localhost:5000        |
| Editor    | http://localhost:5173/editor |
| Redis     | localhost:6379               |

---

## 🛑 Stop Commands

```powershell
# Stop Redis container:
docker stop antigravity_redis

# Stop Worker / Backend / Frontend:
# Press Ctrl+C in each terminal window
```

---

## 🔄 Quick Restart (Redis only)

```powershell
docker restart antigravity_redis
```
docker start antigravity_redis