# ╔══════════════════════════════════════════════╗
# ║        Antigravity — Start All Services      ║
# ╚══════════════════════════════════════════════╝

$ROOT = $PSScriptRoot

Write-Host ""
Write-Host "  🚀 Starting Antigravity Platform..." -ForegroundColor Cyan
Write-Host ""

# ── Step 1: Start Redis (Docker) ───────────────────────────────────────────
Write-Host "  📦 [1/4] Starting Redis..." -ForegroundColor Yellow

$redisRunning = docker ps --filter "ancestor=redis:7-alpine" --format "{{.ID}}" 2>$null
if ($redisRunning) {
    Write-Host "      ✅ Redis already running — skipping" -ForegroundColor Green
} else {
    docker run -d -p 6379:6379 --name antigravity_redis redis:7-alpine 2>$null
    if ($LASTEXITCODE -ne 0) {
        # Container might exist but be stopped — try starting it
        docker start antigravity_redis 2>$null
        if ($LASTEXITCODE -ne 0) {
            Write-Host "      ⚠️  Could not start Redis. Is Docker Desktop running?" -ForegroundColor Red
        } else {
            Write-Host "      ✅ Redis restarted" -ForegroundColor Green
        }
    } else {
        Write-Host "      ✅ Redis started on port 6379" -ForegroundColor Green
    }
}

Start-Sleep -Seconds 1

# ── Step 2: Start Worker ───────────────────────────────────────────────────
Write-Host "  ⚙️  [2/4] Starting Worker..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$ROOT\worker'; Write-Host '--- WORKER ---' -ForegroundColor Cyan; npm run dev" -WindowStyle Normal
Write-Host "      ✅ Worker launched in new window" -ForegroundColor Green

Start-Sleep -Milliseconds 500

# ── Step 3: Start Backend ──────────────────────────────────────────────────
Write-Host "  🔧 [3/4] Starting Backend (port 5000)..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$ROOT\backend'; Write-Host '--- BACKEND ---' -ForegroundColor Magenta; npm run dev" -WindowStyle Normal
Write-Host "      ✅ Backend launched in new window" -ForegroundColor Green

Start-Sleep -Milliseconds 500

# ── Step 4: Start Frontend ─────────────────────────────────────────────────
Write-Host "  🌐 [4/4] Starting Frontend (port 5173)..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$ROOT\frontend'; Write-Host '--- FRONTEND ---' -ForegroundColor Blue; npm run dev" -WindowStyle Normal
Write-Host "      ✅ Frontend launched in new window" -ForegroundColor Green

# ── Done ───────────────────────────────────────────────────────────────────
Write-Host ""
Write-Host "  ════════════════════════════════════════" -ForegroundColor DarkGray
Write-Host "  ✅ All services started!" -ForegroundColor Green
Write-Host ""
Write-Host "  🌐 Frontend  →  http://localhost:5173" -ForegroundColor Cyan
Write-Host "  🔧 Backend   →  http://localhost:5000" -ForegroundColor Cyan
Write-Host "  📝 Editor    →  http://localhost:5173/editor" -ForegroundColor Cyan
Write-Host "  📦 Redis     →  localhost:6379" -ForegroundColor Cyan
Write-Host ""
Write-Host "  Press any key to exit this window..." -ForegroundColor DarkGray
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
