import { useState, useRef, useEffect, useCallback } from "react";
import Editor from "@monaco-editor/react";

// ─── Constants ────────────────────────────────────────────────────────────────
const VERDICT_META = {
  AC:      { label: "Accepted",             color: "#22c55e", bg: "rgba(34,197,94,0.12)",  icon: "✓" },
  WA:      { label: "Wrong Answer",         color: "#ef4444", bg: "rgba(239,68,68,0.12)",   icon: "✗" },
  TLE:     { label: "Time Limit Exceeded",  color: "#f59e0b", bg: "rgba(245,158,11,0.12)",  icon: "⏱" },
  MLE:     { label: "Memory Limit Exceeded",color: "#a855f7", bg: "rgba(168,85,247,0.12)", icon: "💾" },
  CE:      { label: "Compilation Error",    color: "#f97316", bg: "rgba(249,115,22,0.12)",  icon: "⚠" },
  RE:      { label: "Runtime Error",        color: "#ec4899", bg: "rgba(236,72,153,0.12)",  icon: "💥" },
  PENDING: { label: "Pending",              color: "#6b7280", bg: "rgba(107,114,128,0.12)", icon: "⋯" },
  RUNNING: { label: "Running",              color: "#3b82f6", bg: "rgba(59,130,246,0.12)",  icon: "⟳" },
};

const DEFAULT_CODE = `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios_base::sync_with_stdio(false);
    cin.tie(NULL);
    
    // Write your solution here
    
    return 0;
}
`;

const LANGUAGES = [{ id: "cpp", label: "C++17", monacoId: "cpp" }];

// Mock problem for standalone /editor page (in real use, load from API by questionId)
const MOCK_PROBLEM = {
  id: 1,
  title: "Two Sum",
  difficulty: "EASY",
  timeLimit: 2,
  memoryLimit: 256,
  problemStatement: `Given an array of integers **nums** and an integer **target**, return the indices of the two numbers that add up to target.

You may assume that each input would have exactly one solution, and you may not use the same element twice.

You can return the answer in any order.`,
  inputFormat: `- First line: integer **n** (size of array) and **target**
- Second line: **n** space-separated integers`,
  outputFormat: `Two space-separated integers — the 0-indexed positions`,
  constraints: `- 2 ≤ n ≤ 10⁴
- -10⁹ ≤ nums[i] ≤ 10⁹
- Exactly one valid answer exists`,
  sampleTestCases: [
    { input: "4 9\n2 7 11 15", expectedOutput: "0 1" },
    { input: "3 6\n3 2 4", expectedOutput: "1 2" },
  ],
};

// ─── Verdict Badge ────────────────────────────────────────────────────────────
function VerdictBadge({ verdict, size = "sm" }) {
  const meta = VERDICT_META[verdict] || VERDICT_META.PENDING;
  const isSpinning = verdict === "RUNNING";
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "4px",
        padding: size === "lg" ? "6px 14px" : "3px 10px",
        borderRadius: "20px",
        fontSize: size === "lg" ? "14px" : "12px",
        fontWeight: 600,
        color: meta.color,
        background: meta.bg,
        border: `1px solid ${meta.color}30`,
        animation: isSpinning ? "spin 1s linear infinite" : "none",
        letterSpacing: "0.3px",
      }}
    >
      <span style={{ animation: isSpinning ? "spin 1s linear infinite" : "none" }}>{meta.icon}</span>
      {meta.label}
    </span>
  );
}

// ─── Test Case Panel ──────────────────────────────────────────────────────────
function TestCasePanel({ testCases, setTestCases, activeTab, setActiveTab }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", background: "#0f1117" }}>
      {/* Tabs */}
      <div style={{ display: "flex", borderBottom: "1px solid #1e2433", padding: "0 16px", gap: "4px" }}>
        {testCases.map((tc, i) => (
          <button
            key={i}
            onClick={() => setActiveTab(i)}
            style={{
              padding: "10px 16px",
              background: activeTab === i ? "#1a2030" : "transparent",
              border: "none",
              borderBottom: activeTab === i ? "2px solid #6366f1" : "2px solid transparent",
              color: activeTab === i ? "#e2e8f0" : "#64748b",
              cursor: "pointer",
              fontSize: "13px",
              fontWeight: 500,
              transition: "all 0.15s",
            }}
          >
            Case {i + 1}
          </button>
        ))}
        <button
          onClick={() => {
            const newTcs = [...testCases, { input: "", expectedOutput: "" }];
            setTestCases(newTcs);
            setActiveTab(newTcs.length - 1);
          }}
          style={{
            padding: "10px 12px",
            background: "transparent",
            border: "none",
            color: "#6366f1",
            cursor: "pointer",
            fontSize: "18px",
            lineHeight: 1,
          }}
          title="Add test case"
        >
          +
        </button>
      </div>

      {/* Active test case editor */}
      {testCases[activeTab] && (
        <div style={{ flex: 1, display: "grid", gridTemplateRows: "1fr 1fr", gap: "1px", background: "#1e2433" }}>
          <div style={{ background: "#0f1117", padding: "12px 16px", display: "flex", flexDirection: "column", gap: "6px" }}>
            <label style={{ fontSize: "11px", fontWeight: 600, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.8px" }}>
              Input
            </label>
            <textarea
              value={testCases[activeTab].input}
              onChange={(e) => {
                const updated = [...testCases];
                updated[activeTab] = { ...updated[activeTab], input: e.target.value };
                setTestCases(updated);
              }}
              style={{
                flex: 1, background: "#0a0c14", border: "1px solid #1e2433", borderRadius: "8px",
                color: "#e2e8f0", fontFamily: "'JetBrains Mono', 'Fira Code', monospace", fontSize: "13px",
                padding: "10px 12px", resize: "none", outline: "none", lineHeight: 1.6,
              }}
              placeholder="Enter input here..."
              rows={4}
            />
          </div>
          <div style={{ background: "#0f1117", padding: "12px 16px", display: "flex", flexDirection: "column", gap: "6px" }}>
            <label style={{ fontSize: "11px", fontWeight: 600, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.8px" }}>
              Expected Output
            </label>
            <textarea
              value={testCases[activeTab].expectedOutput}
              onChange={(e) => {
                const updated = [...testCases];
                updated[activeTab] = { ...updated[activeTab], expectedOutput: e.target.value };
                setTestCases(updated);
              }}
              style={{
                flex: 1, background: "#0a0c14", border: "1px solid #1e2433", borderRadius: "8px",
                color: "#e2e8f0", fontFamily: "'JetBrains Mono', 'Fira Code', monospace", fontSize: "13px",
                padding: "10px 12px", resize: "none", outline: "none", lineHeight: 1.6,
              }}
              placeholder="Expected output..."
              rows={4}
            />
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Results Panel ────────────────────────────────────────────────────────────
function ResultsPanel({ jobStatus, compilationError }) {
  if (!jobStatus) return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", color: "#334155", gap: "12px" }}>
      <div style={{ fontSize: "40px" }}>▶</div>
      <p style={{ fontSize: "14px" }}>Run your code to see results here</p>
    </div>
  );

  if (jobStatus.status === "PENDING" || jobStatus.status === "RUNNING") {
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", gap: "16px" }}>
        <div style={{ width: "40px", height: "40px", border: "3px solid #1e2433", borderTop: "3px solid #6366f1", borderRadius: "50%", animation: "spin 1s linear infinite" }} />
        <p style={{ color: "#94a3b8", fontSize: "14px" }}>
          {jobStatus.status === "PENDING" ? "Queued — waiting for a worker..." : "Compiling and running your code..."}
        </p>
      </div>
    );
  }

  if (jobStatus.status === "FAILED") {
    return (
      <div style={{ padding: "20px", color: "#ef4444" }}>
        <h3 style={{ marginBottom: "8px" }}>Execution Failed</h3>
        <pre style={{ background: "#1a0a0a", padding: "12px", borderRadius: "8px", fontSize: "13px", whiteSpace: "pre-wrap" }}>
          {jobStatus.error}
        </pre>
      </div>
    );
  }

  const result = jobStatus.result;
  if (!result) return null;

  const verdictMeta = VERDICT_META[result.overallVerdict] || VERDICT_META.PENDING;

  return (
    <div style={{ height: "100%", overflowY: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: "16px" }}>
      {/* Overall Verdict */}
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "16px 20px", background: verdictMeta.bg,
        border: `1px solid ${verdictMeta.color}30`, borderRadius: "12px",
      }}>
        <div>
          <div style={{ fontSize: "12px", color: "#64748b", marginBottom: "4px", textTransform: "uppercase", letterSpacing: "0.8px" }}>Overall Verdict</div>
          <VerdictBadge verdict={result.overallVerdict} size="lg" />
        </div>
        <div style={{ textAlign: "right", fontSize: "13px", color: "#64748b", display: "flex", flexDirection: "column", gap: "4px" }}>
          {result.totalTime !== undefined && (
            <span>⏱ {result.totalTime}ms total</span>
          )}
          {result.maxMemory !== undefined && (
            <span>💾 {result.maxMemory}MB peak</span>
          )}
        </div>
      </div>

      {/* Compilation Error */}
      {result.overallVerdict === "CE" && result.compilationError && (
        <div style={{ background: "rgba(249,115,22,0.08)", border: "1px solid rgba(249,115,22,0.2)", borderRadius: "10px", padding: "14px 16px" }}>
          <div style={{ fontSize: "12px", color: "#f97316", fontWeight: 600, marginBottom: "8px", textTransform: "uppercase", letterSpacing: "0.8px" }}>
            Compilation Error
          </div>
          <pre style={{ color: "#fcd34d", fontSize: "12px", whiteSpace: "pre-wrap", fontFamily: "monospace", lineHeight: 1.6, margin: 0 }}>
            {result.compilationError}
          </pre>
        </div>
      )}

      {/* Per-test-case results table */}
      {result.testCaseResults && result.testCaseResults.length > 0 && (
        <div>
          <div style={{ fontSize: "12px", color: "#64748b", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.8px", marginBottom: "10px" }}>
            Test Case Results
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {result.testCaseResults.map((tc) => (
              <TestCaseResult key={tc.id} tc={tc} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function TestCaseResult({ tc }) {
  const [expanded, setExpanded] = useState(false);
  const meta = VERDICT_META[tc.verdict] || VERDICT_META.PENDING;

  return (
    <div style={{
      background: "#0a0c14", border: `1px solid ${tc.verdict === "AC" ? "#22c55e20" : "#1e2433"}`,
      borderRadius: "10px", overflow: "hidden",
    }}>
      <button
        onClick={() => setExpanded(!expanded)}
        style={{
          width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between",
          padding: "12px 16px", background: "transparent", border: "none", cursor: "pointer",
          color: "#e2e8f0",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <span style={{ fontSize: "13px", fontWeight: 600, color: "#64748b" }}>Case {tc.id}</span>
          <VerdictBadge verdict={tc.verdict} />
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "16px", fontSize: "12px", color: "#64748b" }}>
          {tc.time !== undefined && <span>⏱ {tc.time}ms</span>}
          {tc.memory !== undefined && <span>💾 {tc.memory}MB</span>}
          <span style={{ transition: "transform 0.2s", transform: expanded ? "rotate(180deg)" : "rotate(0)" }}>▾</span>
        </div>
      </button>

      {expanded && (
        <div style={{ borderTop: "1px solid #1e2433", padding: "12px 16px", display: "flex", flexDirection: "column", gap: "10px" }}>
          {[
            { label: "Input", value: tc.input },
            { label: "Expected", value: tc.expectedOutput },
            { label: "Your Output", value: tc.actualOutput, highlight: tc.verdict !== "AC" },
          ].map(({ label, value, highlight }) => (
            <div key={label}>
              <div style={{ fontSize: "11px", color: "#64748b", marginBottom: "4px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.6px" }}>
                {label}
              </div>
              <pre style={{
                background: highlight ? "rgba(239,68,68,0.06)" : "#0f1117",
                border: `1px solid ${highlight ? "#ef444430" : "#1e2433"}`,
                borderRadius: "6px", padding: "8px 12px", fontSize: "12px",
                color: highlight ? "#fca5a5" : "#94a3b8",
                fontFamily: "monospace", whiteSpace: "pre-wrap", margin: 0, lineHeight: 1.6,
              }}>
                {value || "(empty)"}
              </pre>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Problem Statement Panel ──────────────────────────────────────────────────
function ProblemPanel({ problem }) {
  const diffColor = { EASY: "#22c55e", MEDIUM: "#f59e0b", HARD: "#ef4444" };

  return (
    <div style={{ height: "100%", overflowY: "auto", padding: "24px", display: "flex", flexDirection: "column", gap: "20px", color: "#e2e8f0" }}>
      {/* Header */}
      <div>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "8px" }}>
          <span style={{ fontSize: "13px", fontWeight: 700, color: diffColor[problem.difficulty] || "#64748b",
            background: `${diffColor[problem.difficulty]}15`, padding: "3px 10px", borderRadius: "20px",
            border: `1px solid ${diffColor[problem.difficulty]}30` }}>
            {problem.difficulty}
          </span>
          <span style={{ fontSize: "12px", color: "#475569" }}>⏱ {problem.timeLimit}s</span>
          <span style={{ fontSize: "12px", color: "#475569" }}>💾 {problem.memoryLimit}MB</span>
        </div>
        <h1 style={{ fontSize: "20px", fontWeight: 700, margin: 0, color: "#f1f5f9" }}>{problem.title}</h1>
      </div>

      {/* Statement */}
      <Section title="Problem Statement">
        <p style={{ color: "#94a3b8", lineHeight: 1.8, fontSize: "14px", margin: 0 }}>
          {problem.problemStatement}
        </p>
      </Section>

      {/* Input/Output Format */}
      {problem.inputFormat && (
        <Section title="Input Format">
          <p style={{ color: "#94a3b8", lineHeight: 1.8, fontSize: "14px", margin: 0, whiteSpace: "pre-line" }}>
            {problem.inputFormat}
          </p>
        </Section>
      )}
      {problem.outputFormat && (
        <Section title="Output Format">
          <p style={{ color: "#94a3b8", lineHeight: 1.8, fontSize: "14px", margin: 0 }}>
            {problem.outputFormat}
          </p>
        </Section>
      )}
      {problem.constraints && (
        <Section title="Constraints">
          <p style={{ color: "#94a3b8", lineHeight: 1.8, fontSize: "14px", margin: 0, whiteSpace: "pre-line" }}>
            {problem.constraints}
          </p>
        </Section>
      )}

      {/* Sample test cases */}
      {problem.sampleTestCases && problem.sampleTestCases.length > 0 && (
        <Section title="Sample Test Cases">
          {problem.sampleTestCases.map((tc, i) => (
            <div key={i} style={{ marginBottom: "16px" }}>
              <div style={{ fontSize: "12px", color: "#64748b", marginBottom: "8px", fontWeight: 600 }}>Example {i + 1}</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                {[{ label: "Input", val: tc.input }, { label: "Output", val: tc.expectedOutput }].map(({ label, val }) => (
                  <div key={label}>
                    <div style={{ fontSize: "11px", color: "#64748b", marginBottom: "4px", textTransform: "uppercase", letterSpacing: "0.6px" }}>{label}</div>
                    <pre style={{ background: "#0a0c14", border: "1px solid #1e2433", borderRadius: "8px", padding: "10px 12px", fontSize: "13px", color: "#94a3b8", margin: 0, fontFamily: "monospace" }}>
                      {val}
                    </pre>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </Section>
      )}
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div>
      <h3 style={{ fontSize: "13px", fontWeight: 700, color: "#6366f1", textTransform: "uppercase",
        letterSpacing: "1px", margin: "0 0 10px", borderBottom: "1px solid #1e2433", paddingBottom: "8px" }}>
        {title}
      </h3>
      {children}
    </div>
  );
}

// ─── Main CodeEditor Page ─────────────────────────────────────────────────────
export default function CodeEditor() {
  const [code, setCode] = useState(DEFAULT_CODE);
  const [language, setLanguage] = useState("cpp");
  const [bottomTab, setBottomTab] = useState("testcases"); // "testcases" | "results"
  const [testCases, setTestCases] = useState(
    MOCK_PROBLEM.sampleTestCases.map((tc) => ({ ...tc }))
  );
  const [activeTestCase, setActiveTestCase] = useState(0);
  const [jobStatus, setJobStatus] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const pollingRef = useRef(null);
  const editorRef = useRef(null);

  // Left panel: problem | Right top: editor | Right bottom: test/results
  const [leftWidth, setLeftWidth] = useState(38); // % of total width
  const [bottomHeight, setBottomHeight] = useState(35); // % of right panel height
  const isDraggingH = useRef(false);
  const isDraggingV = useRef(false);
  const containerRef = useRef(null);

  // ── Polling ──────────────────────────────────────────────────────────────────
  const pollJob = useCallback(async (jobId) => {
    try {
      const res = await fetch(`http://localhost:5000/api/execute/${jobId}/status`);
      const data = await res.json();
      setJobStatus(data);

      if (data.status === "DONE" || data.status === "FAILED") {
        clearInterval(pollingRef.current);
        setIsRunning(false);
        setIsSubmitting(false);
        setBottomTab("results");
      }
    } catch {
      clearInterval(pollingRef.current);
      setIsRunning(false);
      setIsSubmitting(false);
    }
  }, []);

  const submitToAPI = useCallback(async (isSubmit = false) => {
    clearInterval(pollingRef.current);
    setJobStatus({ status: "PENDING" });
    setBottomTab("results");

    if (isSubmit) setIsSubmitting(true);
    else setIsRunning(true);

    const payload = {
      code,
      language,
      timeLimit: MOCK_PROBLEM.timeLimit,
      memoryLimit: MOCK_PROBLEM.memoryLimit,
      questionId: MOCK_PROBLEM.id,
      testCases: isSubmit
        ? [...testCases, ...(MOCK_PROBLEM.sampleTestCases.map((tc) => ({ ...tc, isHidden: true })))]
        : testCases,
    };

    try {
      const res = await fetch("http://localhost:5000/api/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.message);

      // Start polling
      pollingRef.current = setInterval(() => pollJob(data.jobId), 1000);
    } catch (err) {
      setJobStatus({ status: "FAILED", error: err.message });
      setIsRunning(false);
      setIsSubmitting(false);
    }
  }, [code, language, testCases, pollJob]);

  useEffect(() => () => clearInterval(pollingRef.current), []);

  // ── Horizontal drag (left panel resize) ─────────────────────────────────────
  const onMouseMoveH = useCallback((e) => {
    if (!isDraggingH.current || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const pct = ((e.clientX - rect.left) / rect.width) * 100;
    setLeftWidth(Math.max(20, Math.min(60, pct)));
  }, []);

  const onMouseMoveV = useCallback((e) => {
    if (!isDraggingV.current || !containerRef.current) return;
    const rightPanel = containerRef.current.querySelector("#right-panel");
    if (!rightPanel) return;
    const rect = rightPanel.getBoundingClientRect();
    const pct = ((e.clientY - rect.top) / rect.height) * 100;
    setBottomHeight(Math.max(15, Math.min(70, 100 - pct)));
  }, []);

  const onMouseUp = useCallback(() => {
    isDraggingH.current = false;
    isDraggingV.current = false;
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
  }, []);

  useEffect(() => {
    window.addEventListener("mousemove", onMouseMoveH);
    window.addEventListener("mousemove", onMouseMoveV);
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      window.removeEventListener("mousemove", onMouseMoveH);
      window.removeEventListener("mousemove", onMouseMoveV);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, [onMouseMoveH, onMouseMoveV, onMouseUp]);

  const problem = MOCK_PROBLEM;

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: #060810; }
        ::-webkit-scrollbar { width: 5px; height: 5px; }
        ::-webkit-scrollbar-track { background: #0a0c14; }
        ::-webkit-scrollbar-thumb { background: #1e2433; border-radius: 3px; }
        ::-webkit-scrollbar-thumb:hover { background: #2d3748; }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }
        .run-btn:hover { background: #4f46e5 !important; transform: translateY(-1px); box-shadow: 0 4px 12px rgba(99,102,241,0.4) !important; }
        .submit-btn:hover { background: #16a34a !important; transform: translateY(-1px); box-shadow: 0 4px 12px rgba(34,197,94,0.4) !important; }
        .run-btn:active, .submit-btn:active { transform: translateY(0) !important; }
        .panel-tab:hover { color: #e2e8f0 !important; }
        .drag-handle-h:hover, .drag-handle-v:hover { background: #6366f1 !important; }
      `}</style>

      {/* ── Top Bar ─────────────────────────────────────────────────────────── */}
      <header style={{
        height: "52px", background: "#0a0c14", borderBottom: "1px solid #1e2433",
        display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "0 20px", position: "sticky", top: 0, zIndex: 100,
        fontFamily: "'Inter', sans-serif",
      }}>
        {/* Logo + Problem Title */}
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <div style={{
              width: "28px", height: "28px", background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
              borderRadius: "8px", display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: "14px", fontWeight: 800, color: "#fff",
            }}>A</div>
            <span style={{ fontSize: "14px", fontWeight: 700, color: "#f1f5f9" }}>Antigravity</span>
          </div>
          <div style={{ width: "1px", height: "20px", background: "#1e2433" }} />
          <span style={{ fontSize: "14px", color: "#94a3b8" }}>{problem.title}</span>
        </div>

        {/* Language selector + Buttons */}
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            style={{
              background: "#1a2030", border: "1px solid #2d3748", borderRadius: "8px",
              color: "#e2e8f0", padding: "6px 12px", fontSize: "13px", cursor: "pointer",
              fontFamily: "'Inter', sans-serif", outline: "none",
            }}
          >
            {LANGUAGES.map((l) => (
              <option key={l.id} value={l.id}>{l.label}</option>
            ))}
          </select>

          <button
            className="run-btn"
            onClick={() => submitToAPI(false)}
            disabled={isRunning || isSubmitting}
            style={{
              padding: "7px 18px", background: "#4338ca", border: "none", borderRadius: "8px",
              color: "#fff", fontSize: "13px", fontWeight: 600, cursor: "pointer",
              display: "flex", alignItems: "center", gap: "6px",
              transition: "all 0.15s", opacity: (isRunning || isSubmitting) ? 0.6 : 1,
              fontFamily: "'Inter', sans-serif",
            }}
          >
            {isRunning ? (
              <><div style={{ width: "12px", height: "12px", border: "2px solid #ffffff40", borderTop: "2px solid #fff", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} /> Running...</>
            ) : (
              <><span>▷</span> Run Code</>
            )}
          </button>

          <button
            className="submit-btn"
            onClick={() => submitToAPI(true)}
            disabled={isRunning || isSubmitting}
            style={{
              padding: "7px 18px", background: "#15803d", border: "none", borderRadius: "8px",
              color: "#fff", fontSize: "13px", fontWeight: 600, cursor: "pointer",
              display: "flex", alignItems: "center", gap: "6px",
              transition: "all 0.15s", opacity: (isRunning || isSubmitting) ? 0.6 : 1,
              fontFamily: "'Inter', sans-serif",
            }}
          >
            {isSubmitting ? (
              <><div style={{ width: "12px", height: "12px", border: "2px solid #ffffff40", borderTop: "2px solid #fff", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} /> Submitting...</>
            ) : (
              <><span>⬆</span> Submit</>
            )}
          </button>
        </div>
      </header>

      {/* ── Main Layout ─────────────────────────────────────────────────────── */}
      <div
        ref={containerRef}
        style={{
          display: "flex", height: "calc(100vh - 52px)",
          fontFamily: "'Inter', sans-serif", background: "#060810",
          overflow: "hidden",
        }}
      >
        {/* ── Left: Problem Panel ────────────────────────────────────────────── */}
        <div style={{ width: `${leftWidth}%`, minWidth: "0", overflowY: "auto", background: "#0a0c14", borderRight: "1px solid #1e2433" }}>
          <ProblemPanel problem={problem} />
        </div>

        {/* ── Horizontal Drag Handle ─────────────────────────────────────────── */}
        <div
          className="drag-handle-h"
          onMouseDown={() => {
            isDraggingH.current = true;
            document.body.style.cursor = "col-resize";
            document.body.style.userSelect = "none";
          }}
          style={{
            width: "4px", background: "#1e2433", cursor: "col-resize",
            transition: "background 0.15s", flexShrink: 0,
          }}
        />

        {/* ── Right Panel ───────────────────────────────────────────────────── */}
        <div id="right-panel" style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
          {/* Editor */}
          <div style={{ height: `${100 - bottomHeight}%`, minHeight: "0", display: "flex", flexDirection: "column" }}>
            <Editor
              height="100%"
              language={LANGUAGES.find((l) => l.id === language)?.monacoId || "cpp"}
              value={code}
              theme="vs-dark"
              onChange={(val) => setCode(val || "")}
              onMount={(editor) => { editorRef.current = editor; }}
              options={{
                fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
                fontSize: 14,
                lineHeight: 1.6,
                minimap: { enabled: false },
                scrollBeyondLastLine: false,
                wordWrap: "on",
                padding: { top: 16 },
                renderLineHighlight: "gutter",
                suggestOnTriggerCharacters: true,
                quickSuggestions: true,
                formatOnPaste: true,
                tabSize: 4,
                cursorBlinking: "smooth",
                cursorSmoothCaretAnimation: "on",
                smoothScrolling: true,
                bracketPairColorization: { enabled: true },
              }}
            />
          </div>

          {/* Vertical Drag Handle */}
          <div
            className="drag-handle-v"
            onMouseDown={() => {
              isDraggingV.current = true;
              document.body.style.cursor = "row-resize";
              document.body.style.userSelect = "none";
            }}
            style={{
              height: "4px", background: "#1e2433", cursor: "row-resize",
              transition: "background 0.15s", flexShrink: 0,
            }}
          />

          {/* Bottom Panel: Test Cases / Results */}
          <div style={{ height: `${bottomHeight}%`, minHeight: "0", display: "flex", flexDirection: "column", background: "#0f1117" }}>
            {/* Tab bar */}
            <div style={{ display: "flex", borderBottom: "1px solid #1e2433", background: "#0a0c14", padding: "0 16px" }}>
              {[
                { id: "testcases", label: "Test Cases" },
                { id: "results", label: "Results", badge: jobStatus?.result?.overallVerdict },
              ].map((tab) => (
                <button
                  key={tab.id}
                  className="panel-tab"
                  onClick={() => setBottomTab(tab.id)}
                  style={{
                    padding: "10px 16px", background: "transparent", border: "none",
                    borderBottom: bottomTab === tab.id ? "2px solid #6366f1" : "2px solid transparent",
                    color: bottomTab === tab.id ? "#e2e8f0" : "#64748b",
                    cursor: "pointer", fontSize: "13px", fontWeight: 500,
                    transition: "all 0.15s", display: "flex", alignItems: "center", gap: "8px",
                  }}
                >
                  {tab.label}
                  {tab.badge && (
                    <span style={{
                      padding: "2px 7px", borderRadius: "12px", fontSize: "11px", fontWeight: 700,
                      color: (VERDICT_META[tab.badge] || {}).color || "#fff",
                      background: (VERDICT_META[tab.badge] || {}).bg || "transparent",
                    }}>
                      {tab.badge}
                    </span>
                  )}
                </button>
              ))}
            </div>

            {/* Panel content */}
            <div style={{ flex: 1, overflow: "hidden" }}>
              {bottomTab === "testcases" ? (
                <TestCasePanel
                  testCases={testCases}
                  setTestCases={setTestCases}
                  activeTab={activeTestCase}
                  setActiveTab={setActiveTestCase}
                />
              ) : (
                <ResultsPanel jobStatus={jobStatus} />
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
