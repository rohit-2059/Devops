import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import { 
  Clock, Menu, ChevronLeft, ChevronRight, Play, UploadCloud, CheckCircle, AlertCircle, GripVertical, Bookmark, Sun, Moon, RotateCcw, PanelRightOpen, PanelRightClose
} from 'lucide-react';
import { io } from 'socket.io-client';

const DUMMY_HYBRID_TEST = {
  title: "Frontend Engineering Assessment",
  duration: 60, // mins
  sections: [
    {
      id: 'sec_1', type: 'MCQ', title: 'Part A: Core Concepts',
      questions: [
        { id: 'm1', text: 'Which hook should be used to perform side effects in functional components?', options: ['useState', 'useEffect', 'useMemo', 'useContext'] },
        { id: 'm2', text: 'What is the default port for local Vite dev server?', options: ['3000', '8080', '5173', '4200'] },
        { id: 'm3', text: 'Which array method returns a new array with all elements that pass the test implemented by the provided function?', options: ['map()', 'filter()', 'reduce()', 'forEach()'] },
        { id: 'm4', text: 'What is the virtual DOM?', options: ['A direct copy of the actual DOM', 'A lightweight JavaScript representation of the DOM', 'A browser plugin', 'A CSS construct'] },
      ]
    },
    {
      id: 'sec_2', type: 'CODING', title: 'Part B: Practical Algorithm',
      questions: [
        { 
          id: 'c1', title: 'Valid Palindrome String',
          problemStatement: 'Given a string `s`, return true if it is a palindrome, or false otherwise.\nA string is a palindrome if it reads the same forward and backward. All letters should be converted to lowercase, and non-alphanumeric characters should be ignored.', 
          inputFormat: 'A single string `s` containing ASCII characters.',
          outputFormat: 'Print "true" if it\'s a palindrome, else print "false".',
          constraints: '1 <= s.length <= 2 * 10^5',
          sampleCases: [{ input: 'A man, a plan, a canal: Panama', output: 'true' }]
        }
      ]
    }
  ]
};

const DEFAULT_TEMPLATES = {
  javascript: 'function solution() {\n  // Write your code here...\n}\n',
  python: 'def solution():\n    # Write your code here...\n    pass\n',
  cpp: '#include <iostream>\n#include <vector>\n#include <algorithm>\n\nusing namespace std;\n\nint main() {\n    // Write your code here...\n    return 0;\n}\n',
  java: 'import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        // Write your code here...\n    }\n}\n'
};

const formatISTDateTime = (dateLike) => {
  const date = new Date(dateLike);
  if (Number.isNaN(date.getTime())) return 'Invalid time';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
};

const TestInterface = () => {
  const [searchParams] = useSearchParams();
  const testId = searchParams.get('testId');
  const assignmentId = searchParams.get('assignmentId');

  const [activeTest, setActiveTest] = useState(DUMMY_HYBRID_TEST);
  const [timeLeft, setTimeLeft] = useState(DUMMY_HYBRID_TEST.duration * 60);
  const [timerActive, setTimerActive] = useState(false);
  const [currentSectionIndex, setCurrentSectionIndex] = useState(0);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  
  // States
  const [mcqAnswers, setMcqAnswers] = useState({});
  const [codingAnswers, setCodingAnswers] = useState({});
  const [markedForReview, setMarkedForReview] = useState({});
  const [codeLanguage, setCodeLanguage] = useState('javascript');
  const [isDarkMode, setIsDarkMode] = useState(false);
  
  // UI Features
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [problemWidth, setProblemWidth] = useState(40); // coding pane width percentage
  const [terminalHeight, setTerminalHeight] = useState(240); // terminal height in pixels
  const [paletteWidth, setPaletteWidth] = useState(380); // right sidebar width in pixels
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [isFinished, setIsFinished] = useState(false);
  const [mockConsoleOutput, setMockConsoleOutput] = useState('');
  const [isRunningCode, setIsRunningCode] = useState(false);
  const [assignmentStatus, setAssignmentStatus] = useState('PENDING');
  const [assignmentScore, setAssignmentScore] = useState(null);
  const [resultOnlyMode, setResultOnlyMode] = useState(false);
  const [assignmentAnalytics, setAssignmentAnalytics] = useState(null);
  const [codingEvaluations, setCodingEvaluations] = useState({});
  const [testConfig, setTestConfig] = useState({
    startDate: null,
    endDate: null,
    webcamProctoring: false,
    microphoneProctoring: false,
    screenSharing: false,
    tabSwitchingPolicy: 'ALLOWED',
  });
  const [accessGate, setAccessGate] = useState({
    allowed: true,
    title: '',
    message: '',
  });
  const [securityEvents, setSecurityEvents] = useState([]);
  const [examStarted, setExamStarted] = useState(false);
  const [instructionAccepted, setInstructionAccepted] = useState(false);
  const [preflightError, setPreflightError] = useState('');
  const [startingTest, setStartingTest] = useState(false);
  const [tabWarningCount, setTabWarningCount] = useState(0);

  // Strict Proctoring States
  const [isFullScreenActive, setIsFullScreenActive] = useState(true);
  const [showTabWarningModal, setShowTabWarningModal] = useState(false);
  const [terminationReason, setTerminationReason] = useState('');

  // Drag states
  const [isDraggingVertical, setIsDraggingVertical] = useState(false);
  const [isDraggingHorizontal, setIsDraggingHorizontal] = useState(false);
  const [isDraggingPalette, setIsDraggingPalette] = useState(false);
  const containerRef = useRef(null);
  const mediaRefs = useRef({ webcamMicStream: null });
  const socketRef = useRef(null);
  const startMarkedRef = useRef(false);
  const proctorLockRef = useRef(false);
  const tabWarningCountRef = useRef(0);
  const lastViolationAtRef = useRef(0);

  const MAX_TAB_WARNINGS = 3;

  const persistAssignmentCompletion = useCallback(async (score = 0) => {
    if (!assignmentId) return;
    if (assignmentId && socketRef.current) {
      socketRef.current.emit('candidate_submitted', { assignmentId: Number(assignmentId), testId: Number(testId) });
    }
    await fetch(`http://localhost:5000/api/tests/assignments/${assignmentId}/result`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: 'COMPLETED',
        score,
      }),
    });
  }, [assignmentId]);

  const stopProctoringSession = useCallback(async () => {
    if (mediaRefs.current.webcamMicStream) {
      mediaRefs.current.webcamMicStream.getTracks().forEach((track) => track.stop());
      mediaRefs.current.webcamMicStream = null;
    }

    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch (err) {
        console.error('Failed to exit fullscreen cleanly', err);
      }
    }
  }, []);

  const lockTestWithReason = useCallback(async (reason) => {
    if (proctorLockRef.current) return;
    proctorLockRef.current = true;
    setTimerActive(false);
    setMockConsoleOutput(`Security policy triggered: ${reason}`);
    setTerminationReason(reason);
    if (socketRef.current) {
        socketRef.current.emit('candidate_terminated', { assignmentId: Number(assignmentId), testId: Number(testId), reason });
    }
    try {
      await persistAssignmentCompletion(0);
    } catch (err) {
      console.error('Failed to persist forced completion', err);
    }
    setAssignmentStatus('COMPLETED');
    setAssignmentScore(0);
    setResultOnlyMode(true);
    await stopProctoringSession();
  }, [persistAssignmentCompletion, stopProctoringSession]);

  const evaluateScheduleAccess = useCallback((cfg) => {
    const now = Date.now();

    if (cfg.startDate && now < new Date(cfg.startDate).getTime()) {
      return {
        allowed: false,
        title: 'Test Not Started Yet',
        message: `This test is scheduled for ${formatISTDateTime(cfg.startDate)} (IST).`,
      };
    }

    if (cfg.endDate && now > new Date(cfg.endDate).getTime()) {
      return {
        allowed: false,
        title: 'Test Window Closed',
        message: `The submission window ended at ${formatISTDateTime(cfg.endDate)} (IST).`,
      };
    }

    return { allowed: true, title: '', message: '' };
  }, []);

  useEffect(() => {
    const loadAssignedTest = async () => {
      if (!testId) return;
      try {
        const response = await fetch(`http://localhost:5000/api/tests/${testId}`);
        if (!response.ok) return;
        const test = await response.json();

        const sections = [];
        const mcqQuestions = (test.questions || [])
          .filter((q) => q.type === 'MCQ')
          .map((q) => {
            let parsedOptions = [];
            try {
              parsedOptions = q.options ? JSON.parse(q.options) : [];
            } catch {
              parsedOptions = [];
            }
            return {
              id: `m_${q.id}`,
              text: q.questionText || 'Untitled MCQ',
              options: parsedOptions,
              correctAnswer: q.correctAnswer,
              marks: Number(q.marks || 0),
            };
          });

        const codingQuestions = (test.questions || [])
          .filter((q) => q.type === 'CODING')
          .map((q) => {
            let parsedSamples = [];
            try {
              parsedSamples = q.sampleTestCases ? JSON.parse(q.sampleTestCases) : [];
            } catch {
              parsedSamples = [];
            }
            return {
              id: `c_${q.id}`,
              title: q.questionText || `Coding Question ${q.id}`,
              problemStatement: q.problemStatement || '',
              inputFormat: q.inputFormat || 'Use standard input.',
              outputFormat: q.outputFormat || 'Print the output to standard output.',
              constraints: q.constraints || 'N/A',
              marks: Number(q.marks || 0),
              sampleCases: parsedSamples.map((tc) => ({
                input: tc.input || '',
                output: tc.expectedOutput ?? tc.output ?? '',
              })),
            };
          });

        if (mcqQuestions.length > 0) {
          sections.push({
            id: 'sec_mcq',
            type: 'MCQ',
            title: 'Part A: MCQ',
            questions: mcqQuestions,
          });
        }

        if (codingQuestions.length > 0) {
          sections.push({
            id: 'sec_coding',
            type: 'CODING',
            title: 'Part B: Coding',
            questions: codingQuestions,
          });
        }

        if (sections.length === 0) return;

        const transformed = {
          title: test.title,
          duration: test.duration || 60,
          sections,
        };

        const loadedConfig = {
          startDate: test.startDate || null,
          endDate: test.endDate || null,
          webcamProctoring: !!test.webcamProctoring,
          microphoneProctoring: !!test.microphoneProctoring,
          screenSharing: false,
          tabSwitchingPolicy: test.tabSwitchingPolicy || 'ALLOWED',
        };

        setActiveTest(transformed);
        setTimeLeft((transformed.duration || 60) * 60);
        setCurrentSectionIndex(0);
        setCurrentQuestionIndex(0);
        setTestConfig(loadedConfig);
        setAccessGate(evaluateScheduleAccess(loadedConfig));
      } catch (err) {
        console.error('Failed to load assigned test', err);
      }
    };

    loadAssignedTest();
  }, [testId, evaluateScheduleAccess]);

  useEffect(() => {
    const loadAssignmentStatus = async () => {
      if (!assignmentId) return;
      const user = JSON.parse(localStorage.getItem('user') || 'null');
      if (!user?.id) return;

      try {
        const res = await fetch(`http://localhost:5000/api/tests/assigned/${user.id}`);
        if (!res.ok) return;
        const data = await res.json();
        const assignment = (data.assignments || []).find((a) => Number(a.id) === Number(assignmentId));
        if (!assignment) return;

        setAssignmentStatus(assignment.status || 'PENDING');
        setAssignmentScore(assignment.score ?? null);
        if (assignment.analytics) {
          setAssignmentAnalytics(assignment.analytics);
        }
        if (assignment.status === 'COMPLETED') {
          proctorLockRef.current = true;
          setResultOnlyMode(true);
          setTimerActive(false);
        }
      } catch (err) {
        console.error('Failed to load assignment status', err);
      }
    };

    loadAssignmentStatus();
  }, [assignmentId]);

  useEffect(() => {
    const gate = evaluateScheduleAccess(testConfig);
    setAccessGate(gate);
  }, [testConfig, evaluateScheduleAccess]);

  useEffect(() => {
    tabWarningCountRef.current = tabWarningCount;
  }, [tabWarningCount]);

  useEffect(() => {
    if (accessGate.allowed) return;
    const interval = setInterval(() => {
      setAccessGate(evaluateScheduleAccess(testConfig));
    }, 30000);
    return () => clearInterval(interval);
  }, [accessGate.allowed, testConfig, evaluateScheduleAccess]);

  useEffect(() => {
    if (!resultOnlyMode && !isFinished) return;
    const shutdown = async () => {
      await stopProctoringSession();
    };
    shutdown();
  }, [resultOnlyMode, isFinished, stopProctoringSession]);

  useEffect(() => {
    if (resultOnlyMode) return;
    if (!accessGate.allowed) return;
    if (!examStarted) return;
    setTimerActive(true);
  }, [resultOnlyMode, accessGate.allowed, examStarted]);

  useEffect(() => {
    const markStarted = async () => {
      if (!assignmentId || !timerActive || resultOnlyMode || assignmentStatus === 'COMPLETED') return;
      if (startMarkedRef.current) return;

      try {
        await fetch(`http://localhost:5000/api/tests/assignments/${assignmentId}/start`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
        });
      } catch (err) {
        console.error('Failed to mark assignment as started', err);
      } finally {
        startMarkedRef.current = true;
      }
    };

    markStarted();
  }, [assignmentId, timerActive, resultOnlyMode, assignmentStatus]);

  useEffect(() => {
    if(!timerActive) return;
    if (timeLeft <= 0) {
      setTimerActive(false);
      handleFinalSubmit();
      return;
    }
    const tid = setInterval(() => setTimeLeft(t => t - 1), 1000);
    return () => clearInterval(tid);
  }, [timerActive, timeLeft]);

  // Runtime end-date enforcer: auto-submit if the test window closes while user is mid-test
  useEffect(() => {
    if (resultOnlyMode || !examStarted || !testConfig.endDate) return;

    const checkWindowClosed = () => {
      if (Date.now() > new Date(testConfig.endDate).getTime()) {
        setTimerActive(false);
        setMockConsoleOutput('⏰ The test window has closed. Your answers are being auto-submitted.');
        handleFinalSubmit();
      }
    };

    const intervalId = setInterval(checkWindowClosed, 10000);
    return () => clearInterval(intervalId);
  }, [resultOnlyMode, examStarted, testConfig.endDate]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (resultOnlyMode || !accessGate.allowed || !examStarted) return;

    const proctorEnabled = testConfig.webcamProctoring || testConfig.microphoneProctoring;
    if (!proctorEnabled && testConfig.tabSwitchingPolicy === 'ALLOWED') return;

    let mounted = true;
    let webcamHealthInterval = null;
    let webcamTrack = null;

    const addSecurityEvent = (text) => {
      setSecurityEvents((prev) => [...prev, `${new Date().toLocaleTimeString('en-IN', { hour12: false })} - ${text}`].slice(-8));
    };

    const handleViolation = async (reason) => {
      if (!mounted) return;
      if (testConfig.tabSwitchingPolicy === 'ALLOWED') return;

      const nowTs = Date.now();
      if (nowTs - lastViolationAtRef.current < 1200) return;
      lastViolationAtRef.current = nowTs;

      const nextWarning = tabWarningCountRef.current + 1;
      tabWarningCountRef.current = nextWarning;
      setTabWarningCount(nextWarning);

      const remaining = MAX_TAB_WARNINGS - nextWarning;
      const warningText = `${reason} (Warning ${Math.min(nextWarning, MAX_TAB_WARNINGS)}/${MAX_TAB_WARNINGS})`;

      addSecurityEvent(warningText);

      if (remaining >= 0) {
        setMockConsoleOutput((prev) => `${prev}\n⚠️ Proctoring Warning: ${warningText}${remaining > 0 ? ` | Remaining before auto-submit: ${remaining}` : ''}`);
      }

      if (nextWarning > MAX_TAB_WARNINGS) {
        await lockTestWithReason('You exceeded the allowed number of violations. Test ended.');
        setShowTabWarningModal(false); // Hide the modal if auto-submitting
        return;
      }

      // Show the strict overlay
      setShowTabWarningModal(true);
    };

    if (testConfig.webcamProctoring && mediaRefs.current.webcamMicStream) {
      webcamTrack = mediaRefs.current.webcamMicStream.getVideoTracks()[0] || null;
      if (webcamTrack) {
        webcamTrack.onended = () => {
          lockTestWithReason('Webcam disconnected. Test auto-submitted by proctoring policy.');
        };
        webcamHealthInterval = setInterval(() => {
          if (!webcamTrack || webcamTrack.readyState === 'ended' || webcamTrack.muted || !webcamTrack.enabled) {
            lockTestWithReason('Webcam is not active. Test auto-submitted by proctoring policy.');
          }
        }, 2000);
      }
    }

    const emitEvent = (eventType, details) => {
        if (socketRef.current) {
            socketRef.current.emit('candidate_event', { assignmentId: Number(assignmentId), testId: Number(testId), eventType, details });
        }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        emitEvent('TAB_SWITCH');
        handleViolation('Tab switch or app switch detected.');
      }
    };

    const onWindowBlur = () => {
      emitEvent('TAB_SWITCH', 'Blur');
      handleViolation('Window focus lost during active test.');
    };

    const onFullScreenChange = () => {
      const isFull = !!document.fullscreenElement;
      setIsFullScreenActive(isFull);
      if (!isFull) {
        emitEvent('FULLSCREEN_EXIT');
        addSecurityEvent('Fullscreen mode exited during active test.');
      }
    };

    const onKeyDown = (event) => {
      const key = event.key.toLowerCase();
      const blockedCombo =
        event.key === 'F12' ||
        (event.ctrlKey && event.shiftKey && ['i', 'j', 'c'].includes(key)) ||
        (event.ctrlKey && ['u', 's'].includes(key));

      if (blockedCombo) {
        event.preventDefault();
        addSecurityEvent('Restricted keyboard shortcut blocked.');
      }
    };

    let lastInternalCopy = '';

    const onPaste = (event) => {
      const pastedText = event.clipboardData?.getData('text') || '';
      if (pastedText && pastedText !== lastInternalCopy) {
        emitEvent('EXTERNAL_PASTE', 'Candidate pasted text from outside the environment.');
        addSecurityEvent('External text paste detected. Violation logged.');
      }
    };

    const onCopy = () => {
      const selection = window.getSelection().toString();
      if (selection) {
        lastInternalCopy = selection;
      }
    };

    const onContextMenu = (event) => {
      event.preventDefault();
      addSecurityEvent('Right click blocked.');
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    document.addEventListener('fullscreenchange', onFullScreenChange);
    window.addEventListener('blur', onWindowBlur);
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('paste', onPaste);
    document.addEventListener('copy', onCopy);
    document.addEventListener('contextmenu', onContextMenu);

    return () => {
      mounted = false;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      document.removeEventListener('fullscreenchange', onFullScreenChange);
      window.removeEventListener('blur', onWindowBlur);
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('paste', onPaste);
      document.removeEventListener('copy', onCopy);
      document.removeEventListener('contextmenu', onContextMenu);

      if (mediaRefs.current.webcamMicStream) {
        mediaRefs.current.webcamMicStream.getTracks().forEach((track) => track.stop());
        mediaRefs.current.webcamMicStream = null;
      }
      if (webcamHealthInterval) {
        clearInterval(webcamHealthInterval);
        webcamHealthInterval = null;
      }
    };
  }, [resultOnlyMode, accessGate.allowed, testConfig, lockTestWithReason, examStarted]);

  const handleStartWithChecks = async () => {
    if (!instructionAccepted) {
      setPreflightError('Please confirm you have read all instructions before starting.');
      return;
    }

    setPreflightError('');
    setStartingTest(true);

    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }

      if (testConfig.webcamProctoring || testConfig.microphoneProctoring) {
        mediaRefs.current.webcamMicStream = await navigator.mediaDevices.getUserMedia({
          video: testConfig.webcamProctoring,
          audio: testConfig.microphoneProctoring,
        });
      }

      setExamStarted(true);

      const userStr = localStorage.getItem('user');
      if (userStr) {
          const parsed = JSON.parse(userStr);
          socketRef.current = io('http://localhost:5000', { transports: ['websocket', 'polling'] });
          socketRef.current.emit('join_test', { assignmentId: Number(assignmentId), userId: parsed.id, testId: Number(testId) });
      }
    } catch (err) {
      setPreflightError('Fullscreen and required permissions are mandatory to start this test.');
      if (mediaRefs.current.webcamMicStream) {
        mediaRefs.current.webcamMicStream.getTracks().forEach((track) => track.stop());
        mediaRefs.current.webcamMicStream = null;
      }
    } finally {
      setStartingTest(false);
    }
  };

  // Handle Drag Resizing for Vertical Split (Problem vs Editor) and Palette
  const handleMouseMove = useCallback((e) => {
    if (isDraggingVertical && containerRef.current) {
      const { left, width } = containerRef.current.getBoundingClientRect();
      const newWidthPercent = ((e.clientX - left) / width) * 100;
      if (newWidthPercent > 20 && newWidthPercent < 80) setProblemWidth(newWidthPercent);
    }
    if (isDraggingHorizontal) {
      const newHeight = window.innerHeight - e.clientY - 60; // 60 is bottom navigator height approx
      if (newHeight > 100 && newHeight < window.innerHeight * 0.7) setTerminalHeight(newHeight);
    }
    if (isDraggingPalette) {
      const newWidth = window.innerWidth - e.clientX;
      if (newWidth > 320 && newWidth < 600) setPaletteWidth(newWidth);
    }
  }, [isDraggingVertical, isDraggingHorizontal, isDraggingPalette]);

  const handleMouseUp = useCallback(() => {
    setIsDraggingVertical(false);
    setIsDraggingHorizontal(false);
    setIsDraggingPalette(false);
  }, []);

  useEffect(() => {
    if (isDraggingVertical || isDraggingHorizontal || isDraggingPalette) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      document.body.style.userSelect = 'none'; // Prevent text selection during drag
    } else {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.userSelect = 'auto';
    }
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDraggingVertical, isDraggingHorizontal, isDraggingPalette, handleMouseMove, handleMouseUp]);

  const formatTime = (seconds) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if(h>0) return `${h.toString().padStart(2,'0')}:${m.toString().padStart(2,'0')}:${s.toString().padStart(2,'0')}`;
    return `${m.toString().padStart(2,'0')}:${s.toString().padStart(2,'0')}`;
  };

  const currentSection = activeTest.sections[currentSectionIndex];
  const currentQuestion = currentSection.questions[currentQuestionIndex];
  const isMcq = currentSection.type === 'MCQ';

  const handleNext = () => {
    if (currentQuestionIndex < currentSection.questions.length - 1) {
      setCurrentQuestionIndex(p => p + 1);
    } else if (currentSectionIndex < activeTest.sections.length - 1) {
      setCurrentSectionIndex(p => p + 1);
      setCurrentQuestionIndex(0);
    }
  };

  const handlePrev = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(p => p - 1);
    } else if (currentSectionIndex > 0) {
      setCurrentSectionIndex(p => p - 1);
      setCurrentQuestionIndex(activeTest.sections[currentSectionIndex - 1].questions.length - 1);
    }
  };

  const jumpToQuestion = (secIdx, qIdx) => {
    setCurrentSectionIndex(secIdx);
    setCurrentQuestionIndex(qIdx);
  };

  const toggleMarkForReview = () => {
    setMarkedForReview(prev => ({
        ...prev,
        [currentQuestion.id]: !prev[currentQuestion.id]
    }));
  };

  const handleMcqSelect = (optIdx) => {
    setMcqAnswers({ ...mcqAnswers, [currentQuestion.id]: optIdx });
  };

  const handleClearResponse = () => {
    if (isMcq) {
      const newAnswers = { ...mcqAnswers };
      delete newAnswers[currentQuestion.id];
      setMcqAnswers(newAnswers);
    } else {
      const newCoding = { ...codingAnswers };
      delete newCoding[currentQuestion.id];
      setCodingAnswers(newCoding);
    }
  };

  const handleCodeChange = (val) => {
    setCodingAnswers({ ...codingAnswers, [currentQuestion.id]: val });
  };

  const handleResetCode = () => {
    setCodingAnswers({ ...codingAnswers, [currentQuestion.id]: DEFAULT_TEMPLATES[codeLanguage] });
  };

  const handleRunCode = async () => {
    if (resultOnlyMode || assignmentStatus === 'COMPLETED') {
      setMockConsoleOutput('This test is already submitted. You can only view the result.');
      return;
    }

    const code = codingAnswers[currentQuestion.id];
    if (!code || code.trim().length === 0) {
      setMockConsoleOutput('Error: Code is empty. Please write some code first.');
      return;
    }

    setIsRunningCode(true);
    setMockConsoleOutput('⏳ Submitting code to execution engine...\n');

    try {
      const normalizedTestCases = (currentQuestion.sampleCases || []).map((tc) => ({
        input: tc.input || '',
        expectedOutput: tc.expectedOutput ?? tc.output ?? '',
      }));

      // Step 1: Submit code to backend
      const submitResponse = await fetch('http://localhost:5000/api/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          language: codeLanguage,
          testCases: normalizedTestCases,
          timeLimit: 2,
          memoryLimit: 256,
          questionId: currentQuestion.id,
        }),
      });

      if (!submitResponse.ok) {
        const err = await submitResponse.json();
        setMockConsoleOutput(`❌ Error: ${err.message}`);
        setIsRunningCode(false);
        return;
      }

      const { jobId } = await submitResponse.json();
      setMockConsoleOutput(`📋 Job ID: ${jobId}\n⏳ Waiting for execution...\n`);

      // Step 2: Poll for job completion
      const pollInterval = setInterval(async () => {
        try {
          const statusResponse = await fetch(`http://localhost:5000/api/execute/${jobId}/status`);
          const status = await statusResponse.json();

          if (status.status === 'RUNNING') {
            setMockConsoleOutput(prev => prev + '.');
          } else if (status.status === 'DONE') {
            clearInterval(pollInterval);
            const result = status.result;

            let output = `✅ Execution Complete\n`;
            output += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
            output += `Overall Verdict: ${result.overallVerdict}\n`;
            output += `Total Time: ${result.totalTime}ms\n`;
            output += `Max Memory: ${result.maxMemory}MB\n`;
            output += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;

            if (result.compilationError) {
              output += `❌ Compilation Error:\n${result.compilationError}\n`;
            } else {
              output += `Test Results:\n`;
              result.testCaseResults?.forEach((tc, idx) => {
                const verdict = tc.verdict === 'AC' ? '✅' : '❌';
                output += `\n${verdict} Test Case ${tc.id}:\n`;
                output += `  Input: ${tc.input}\n`;
                output += `  Expected: ${tc.expectedOutput}\n`;
                output += `  Got: ${tc.actualOutput}\n`;
                output += `  Time: ${tc.time}ms | Memory: ${tc.memory}MB\n`;
              });
            }

            setMockConsoleOutput(output);
            setIsRunningCode(false);
          } else if (status.status === 'FAILED') {
            clearInterval(pollInterval);
            setMockConsoleOutput(`❌ Execution Failed: ${status.error}`);
            setIsRunningCode(false);
          }
        } catch (err) {
          console.error('Poll error:', err);
        }
      }, 500); // Poll every 500ms

      // Timeout after 30 seconds
      setTimeout(() => {
        clearInterval(pollInterval);
        if (isRunningCode) {
          setMockConsoleOutput('⏱️ Execution timed out. Please try again.');
          setIsRunningCode(false);
        }
      }, 30000);

    } catch (err) {
      setMockConsoleOutput(`❌ Error: ${err.message}`);
      setIsRunningCode(false);
    }
  };

  const handleSubmitCode = async () => {
    if (resultOnlyMode || assignmentStatus === 'COMPLETED') {
      setMockConsoleOutput('This test is already submitted. You can only view the result.');
      return;
    }

    const code = codingAnswers[currentQuestion.id];
    if (!code || code.trim().length === 0) {
      setMockConsoleOutput('Error: Code is empty. Please write some code first.');
      return;
    }

    setIsRunningCode(true);
    setMockConsoleOutput('📤 Submitting to judge with all test cases...\n');

    try {
      const normalizedTestCases = (currentQuestion.sampleCases || []).map((tc) => ({
        input: tc.input || '',
        expectedOutput: tc.expectedOutput ?? tc.output ?? '',
      }));

      // Submit code with all test cases (including hidden ones)
      const submitResponse = await fetch('http://localhost:5000/api/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          language: codeLanguage,
          testCases: normalizedTestCases,
          timeLimit: 5, // Slightly higher for submission
          memoryLimit: 512,
          questionId: currentQuestion.id,
        }),
      });

      if (!submitResponse.ok) {
        const err = await submitResponse.json();
        setMockConsoleOutput(`❌ Error: ${err.message}`);
        setIsRunningCode(false);
        return;
      }

      const { jobId } = await submitResponse.json();
      setMockConsoleOutput(`📋 Submission ID: ${jobId}\n⏳ Judging in progress...\n`);

      // Poll for completion
      const pollInterval = setInterval(async () => {
        try {
          const statusResponse = await fetch(`http://localhost:5000/api/execute/${jobId}/status`);
          const status = await statusResponse.json();

          if (status.status === 'RUNNING') {
            setMockConsoleOutput(prev => prev + '.');
          } else if (status.status === 'DONE') {
            clearInterval(pollInterval);
            const result = status.result;

            const allCases = result.testCaseResults || [];
            const passedCases = allCases.filter((tc) => tc.verdict === 'AC').length;
            const hiddenCases = allCases.filter((tc) => tc.isHidden);
            const shownCases = allCases.filter((tc) => !tc.isHidden);
            const hiddenPassed = hiddenCases.filter((tc) => tc.verdict === 'AC').length;

            setCodingEvaluations((prev) => ({
              ...prev,
              [currentQuestion.id]: {
                passedCases,
                totalCases: allCases.length,
                hiddenCases: hiddenCases.length,
                hiddenPassed,
                shownCases: shownCases.length,
                verdict: result.overallVerdict,
              }
            }));

            let output = `🎉 Submission Judged\n`;
            output += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
            output += `Verdict: ${result.overallVerdict}\n`;
            output += `Total Time: ${result.totalTime}ms\n`;
            output += `Max Memory: ${result.maxMemory}MB\n`;
            output += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;

            if (result.compilationError) {
              output += `❌ Compilation Error:\n${result.compilationError}\n`;
            } else {
              output += `Test Results:\n`;
              shownCases.forEach((tc) => {
                const verdict = tc.verdict === 'AC' ? '✅' : '❌';
                output += `\n${verdict} Test ${tc.id}: ${tc.verdict}\n`;
                output += `  Time: ${tc.time}ms | Memory: ${tc.memory}MB\n`;
              });
              output += `\nHidden Cases: ${hiddenPassed}/${hiddenCases.length} passed\n`;
            }

            setMockConsoleOutput(output);
            setIsRunningCode(false);
          } else if (status.status === 'FAILED') {
            clearInterval(pollInterval);
            setMockConsoleOutput(`❌ Submission Failed: ${status.error}`);
            setIsRunningCode(false);
          }
        } catch (err) {
          console.error('Poll error:', err);
        }
      }, 500);

      // Timeout after 60 seconds
      setTimeout(() => {
        clearInterval(pollInterval);
        if (isRunningCode) {
          setMockConsoleOutput('⏱️ Submission judging timed out.');
          setIsRunningCode(false);
        }
      }, 60000);

    } catch (err) {
      setMockConsoleOutput(`❌ Error: ${err.message}`);
      setIsRunningCode(false);
    }
  };

  const calcStats = () => {
    let attempted = 0;
    let total = 0;
    activeTest.sections.forEach(s => {
      s.questions.forEach(q => {
        total++;
        if (s.type === 'MCQ' && mcqAnswers[q.id] !== undefined) attempted++;
        if (s.type === 'CODING' && codingAnswers[q.id] && codingAnswers[q.id].trim().length > 0) attempted++;
      });
    });
    return { attempted, total, unattempted: total - attempted };
  };

  const handleFinalSubmit = () => {
    const submitEvaluation = async () => {
      if (!assignmentId) {
        setIsSubmitModalOpen(false);
        setIsFinished(true);
        setTimerActive(false);
        await stopProctoringSession();
        return;
      }

      try {
        const response = await fetch(`http://localhost:5000/api/tests/assignments/${assignmentId}/evaluate-submit`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mcqAnswers,
            codingEvaluations,
          }),
        });

        if (!response.ok) {
          const err = await response.json();
          setMockConsoleOutput(`❌ Final submit failed: ${err.message || 'Unknown error'}`);
          setIsSubmitModalOpen(false);
          return;
        }

        const data = await response.json();
        setAssignmentStatus('COMPLETED');
        setAssignmentScore(data.analytics?.score ?? 0);
        setAssignmentAnalytics(data.analytics || null);
        setResultOnlyMode(true);
        setTimerActive(false);
        setIsSubmitModalOpen(false);
        await stopProctoringSession();
      } catch (err) {
        console.error('Failed to submit evaluated assignment', err);
        setMockConsoleOutput('❌ Final submit failed due to network/server error.');
        setIsSubmitModalOpen(false);
      }
    };

    submitEvaluation();
  };

  if (!accessGate.allowed) {
    return (
      <div className={`min-h-screen flex items-center justify-center font-sans tracking-tight ${isDarkMode ? 'bg-slate-900' : 'bg-gray-50'}`}>
        <div className={`${isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-gray-200'} p-12 rounded-lg shadow-sm border text-center max-w-xl w-full`}>
          <AlertCircle size={56} className="text-amber-500 mx-auto mb-6" strokeWidth={1.5} />
          <h1 className={`text-3xl font-semibold mb-2 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>{accessGate.title || 'Access Restricted'}</h1>
          <p className={`${isDarkMode ? 'text-slate-400' : 'text-gray-600'} mb-6`}>{accessGate.message || 'You cannot access this test right now.'}</p>
          {(testConfig.startDate || testConfig.endDate) && (
            <div className={`text-sm rounded-md border p-4 ${isDarkMode ? 'bg-slate-900 border-slate-700 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-700'}`}>
              <div>Start (IST): {testConfig.startDate ? formatISTDateTime(testConfig.startDate) : 'Immediate'}</div>
              <div>End (IST): {testConfig.endDate ? formatISTDateTime(testConfig.endDate) : 'No end window'}</div>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (resultOnlyMode) {
    return (
      <div className={`min-h-screen flex items-center justify-center font-sans tracking-tight ${isDarkMode ? 'bg-slate-900' : 'bg-gray-50'}`}>
        <div className={`${isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-gray-200'} p-12 rounded-lg shadow-sm border text-center max-w-lg w-full`}>
          {terminationReason ? (
            <AlertCircle size={56} className="text-rose-500 mx-auto mb-6" strokeWidth={1.5} />
          ) : (
            <CheckCircle size={56} className="text-emerald-500 mx-auto mb-6" strokeWidth={1.5} />
          )}
          <h1 className={`text-3xl font-semibold mb-2 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>{terminationReason ? 'Test Cancelled' : 'Result Available'}</h1>
          <p className={`${isDarkMode ? (terminationReason ? 'text-rose-400' : 'text-slate-400') : (terminationReason ? 'text-rose-600 font-medium' : 'text-gray-500')} mb-8`}>{terminationReason || 'This test has already been submitted. Retake is disabled.'}</p>
          <div className={`p-5 rounded-md border ${isDarkMode ? 'bg-slate-900 border-slate-700 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800'}`}>
            <div className="text-sm uppercase tracking-wider mb-2">Submission Status</div>
            <div className="text-2xl font-bold mb-3">{assignmentStatus}</div>
            <div className="text-sm uppercase tracking-wider mb-2">Score</div>
            <div className="text-3xl font-bold text-emerald-500">{assignmentScore ?? 'Pending'}</div>
            {assignmentAnalytics && (
              <div className="mt-4 text-sm text-left space-y-1">
                <div>Total: {assignmentAnalytics.totalMarks}</div>
                <div>MCQ: {assignmentAnalytics.mcqScore}</div>
                <div>Coding: {assignmentAnalytics.codingScore}</div>
                <div>Percent: {assignmentAnalytics.percentage}%</div>
              </div>
            )}
          </div>
          <button 
            className={`mt-8 px-8 py-3 rounded-xl font-bold transition-all shadow-md active:scale-95 ${isDarkMode ? 'bg-slate-700 hover:bg-slate-600 text-white shadow-slate-900/50' : 'bg-slate-900 hover:bg-black text-white shadow-slate-900/20'}`}
            onClick={() => window.location.href = '/dashboard'}
          >
            Return to Dashboard
          </button>
        </div>
      </div>
    );
  }

  if (!examStarted) {
    return (
      <div className={`min-h-screen flex items-center justify-center font-sans tracking-tight ${isDarkMode ? 'bg-slate-900' : 'bg-gray-50'}`}>
        <div className={`${isDarkMode ? 'bg-slate-800 border-slate-700 text-slate-200' : 'bg-white border-slate-200 text-slate-800'} p-8 rounded-xl shadow-sm border max-w-2xl w-full`}>
          <h1 className={`text-2xl font-bold mb-2 ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>Read Before Starting</h1>
          <p className={`${isDarkMode ? 'text-slate-400' : 'text-slate-600'} mb-6`}>
            Please review all rules and permissions. The test starts only after you confirm and grant required access.
          </p>

          <div className={`rounded-lg border p-4 mb-6 ${isDarkMode ? 'border-slate-700 bg-slate-900' : 'border-slate-200 bg-slate-50'}`}>
            <h2 className={`text-sm font-semibold uppercase tracking-wide mb-3 ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>Instructions</h2>
            <ul className={`text-sm space-y-2 ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>
              <li>1. Test starts in fullscreen mode and should stay fullscreen.</li>
              <li>2. Tab or window switching is not allowed beyond 3 warnings.</li>
              <li>3. On 4th violation, the test is auto-submitted.</li>
              <li>4. Keep webcam active throughout the test (if enabled).</li>
              <li>5. Copy, paste, right click, and developer shortcuts are restricted.</li>
            </ul>
          </div>

          <div className={`rounded-lg border p-4 mb-6 ${isDarkMode ? 'border-slate-700 bg-slate-900' : 'border-slate-200 bg-slate-50'}`}>
            <h2 className={`text-sm font-semibold uppercase tracking-wide mb-3 ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>Permissions This Test Will Ask</h2>
            <ul className={`text-sm space-y-2 ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>
              <li>1. Fullscreen access (mandatory).</li>
              <li>2. Camera permission {testConfig.webcamProctoring ? '(required)' : '(optional for this test)'}.</li>
              <li>3. Microphone permission {testConfig.microphoneProctoring ? '(required)' : '(optional for this test)'}.</li>
            </ul>
          </div>

          <label className="inline-flex items-center gap-3 text-sm mb-4 cursor-pointer">
            <input
              type="checkbox"
              checked={instructionAccepted}
              onChange={(e) => setInstructionAccepted(e.target.checked)}
              className="w-4 h-4"
            />
            I have read and understood all instructions and permissions.
          </label>

          {preflightError && (
            <div className="mb-4 text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg p-3">{preflightError}</div>
          )}

          <button
            onClick={handleStartWithChecks}
            disabled={startingTest}
            className="w-full inline-flex items-center justify-center px-6 py-3 rounded-lg font-semibold cursor-pointer transition-all border-none text-base gap-2 disabled:opacity-70 bg-gradient-to-br from-indigo-600 to-sky-500 text-white"
          >
            {startingTest ? 'Starting Test...' : 'Start Test'}
          </button>
        </div>
      </div>
    );
  }

  if (isFinished) {
    const stats = calcStats();
    return (
      <div className={`min-h-screen flex items-center justify-center font-sans tracking-tight ${isDarkMode ? 'bg-slate-900' : 'bg-gray-50'}`}>
        <div className={`${isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-gray-200'} p-12 rounded-lg shadow-sm border text-center max-w-lg w-full`}>
          <CheckCircle size={56} className="text-blue-500 mx-auto mb-6" strokeWidth={1.5} />
          <h1 className={`text-3xl font-semibold mb-2 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>Assessment Submitted</h1>
          <p className={`${isDarkMode ? 'text-slate-400' : 'text-gray-500'} mb-10`}>Your responses have been successfully recorded. You may safely close this window.</p>
          <div className={`grid grid-cols-2 gap-4 text-left border-t pt-6 ${isDarkMode ? 'border-slate-700' : 'border-gray-100'}`}>
            <div className={`p-4 rounded-md ${isDarkMode ? 'bg-blue-900/30' : 'bg-blue-50/50'}`}>
              <span className="text-blue-500 text-sm font-semibold uppercase tracking-widest">Attempted</span>
              <h3 className={`text-4xl font-bold mt-1 ${isDarkMode ? 'text-blue-400' : 'text-blue-900'}`}>{stats.attempted}</h3>
            </div>
            <div className={`p-4 rounded-md ${isDarkMode ? 'bg-slate-700/50' : 'bg-gray-50'}`}>
              <span className={`${isDarkMode ? 'text-slate-400' : 'text-gray-500'} text-sm font-semibold uppercase tracking-widest`}>Unattempted</span>
              <h3 className={`text-4xl font-bold mt-1 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>{stats.unattempted}</h3>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Theme Variables
  const tBg = isDarkMode ? 'bg-slate-900' : 'bg-white';
  const tText = isDarkMode ? 'text-slate-200' : 'text-gray-800';
  const tTextStrong = isDarkMode ? 'text-white' : 'text-gray-900';
  const tTextMuted = isDarkMode ? 'text-slate-400' : 'text-gray-500';
  const tBorder = isDarkMode ? 'border-slate-700' : 'border-gray-200';
  const tPanel = isDarkMode ? 'bg-slate-800' : 'bg-gray-50';
  const tHover = isDarkMode ? 'hover:bg-slate-800' : 'hover:bg-gray-50';

  const markButtonStyling = markedForReview[currentQuestion.id]
    ? isDarkMode 
      ? 'bg-amber-900/40 text-amber-400 border border-amber-700/50 hover:bg-amber-900/60'
      : 'bg-amber-100 text-amber-700 border border-amber-200 hover:bg-amber-200'
    : isDarkMode
      ? 'bg-slate-800 border border-slate-600 text-slate-300 hover:bg-slate-700'
      : 'bg-white border border-gray-300 text-gray-600 hover:bg-gray-50';

  return (
    <div className={`min-h-screen flex flex-col font-sans tracking-tight ${tBg} ${tText} ${isDraggingVertical||isDraggingHorizontal||isDraggingPalette ? 'cursor-grabbing' : ''}`}>
      
      {/* Top Navbar - Always Darker Premium Feel */}
      <header className="h-[60px] bg-slate-900 border-b border-slate-950 flex items-center justify-between px-6 shrink-0 shadow-sm z-10 w-full fixed top-0 text-white">
        <div className="flex items-center gap-4">
          <div className="font-semibold text-[17px] text-white">
            {activeTest.title}
          </div>
        </div>
        
        <div className="flex items-center gap-5">
          <div className="text-xs px-3 py-1 rounded-full border border-slate-700 bg-slate-800 text-slate-300">
            Tab Policy: {testConfig.tabSwitchingPolicy}
          </div>
          {securityEvents.length > 0 && (
            <div className="text-xs px-3 py-1 rounded-full border border-amber-700 bg-amber-900/30 text-amber-300">
              Alerts: {securityEvents.length} | Tab Warnings: {Math.min(tabWarningCount, MAX_TAB_WARNINGS)}/{MAX_TAB_WARNINGS}
            </div>
          )}
          {/* Light/Dark Toggle */}
          <button 
            onClick={() => setIsDarkMode(!isDarkMode)}
            className="p-2 hover:bg-slate-800 rounded-full text-slate-300 transition-colors"
            title="Toggle Light/Dark Mode"
          >
            {isDarkMode ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          <div className={`flex items-center gap-2 px-4 py-1.5 rounded-full ${timeLeft < 300 ? 'text-red-400 bg-red-900/30 border border-red-800' : 'text-slate-200 bg-slate-800 border border-slate-700'}`}>
            <Clock size={16} className={timeLeft < 300 ? 'animate-pulse' : ''} /> 
            <span className="font-semibold font-mono text-[15px]">{formatTime(timeLeft)}</span>
          </div>
          
          <button 
            onClick={() => setIsSubmitModalOpen(true)} 
            className="bg-red-500/10 hover:bg-red-500/20 text-red-400 px-5 py-1.5 rounded-full font-bold transition-colors border border-red-500/30 active:scale-95 text-[14px]"
          >
            Submit Test
          </button>
          
          {/* Hamburger Menu Header - only visible when sidebar is closed */}
          {!isSidebarOpen && (
            <button 
              onClick={() => setIsSidebarOpen(true)}
              className={`ml-2 p-2 rounded transition-colors hover:bg-slate-800 text-slate-300`}
              title="Open Palette"
            >
              <PanelRightOpen size={22} strokeWidth={2} />
            </button>
          )}
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden relative mt-[60px]">
        
        {/* Main Content Area */}
        <main className={`flex-1 flex flex-col overflow-hidden relative ${tBg}`} ref={containerRef}>
          
           {/* Section Header */}
           <div className={`h-[64px] px-10 ${tBg} border-b ${tBorder} flex gap-3 items-center shrink-0`}>
             <span className="font-semibold text-blue-600 text-[15px] hover:underline cursor-pointer">{currentSection.title}</span>
             <span className={tTextMuted}>|</span>
             <span className={`${tTextMuted} text-[13px] font-medium uppercase tracking-wider`}>Question {currentQuestionIndex + 1} of {currentSection.questions.length}</span>
           </div>

          {/* MCQ VIEW */}
          {isMcq ? (
            <div className="px-12 py-14 flex-1 overflow-y-auto w-full max-w-6xl mx-auto">
              {/* Question Header with Bookmark */}
              <div className="flex justify-between items-start mb-12">
                <h2 className={`text-[22px] font-semibold leading-[1.6] ${tTextStrong} flex flex-1`}>
                  <span className={`${tTextMuted} font-normal mr-4 whitespace-nowrap`}>{currentQuestionIndex + 1}.</span> 
                  <span>{currentQuestion.text}</span>
                </h2>
                <button 
                  onClick={toggleMarkForReview}
                  title="Mark to Visit Later"
                  className={`shrink-0 ml-8 px-4 py-2 rounded font-semibold flex items-center gap-2 text-[13px] ${markButtonStyling}`}
                >
                  <Bookmark size={16} fill={markedForReview[currentQuestion.id] ? "currentColor" : "none"} strokeWidth={markedForReview[currentQuestion.id] ? 0 : 2}/>
                  {markedForReview[currentQuestion.id] ? 'Marked' : 'Mark to Revisit'}
                </button>
              </div>
              
              <div className={`flex flex-col border-t ${tBorder}`}>
                {currentQuestion.options.map((opt, idx) => {
                  const isSelected = mcqAnswers[currentQuestion.id] === idx;
                  const selectedBg = isDarkMode ? 'bg-blue-900/20' : 'bg-blue-50/40';
                  const optionTextClass = isSelected 
                    ? `font-medium ${isDarkMode ? 'text-blue-400' : 'text-gray-900'}` 
                    : tText;

                  return (
                    <div 
                      key={idx} 
                      onClick={() => handleMcqSelect(idx)}
                      className={`py-6 px-10 border-b ${tBorder} flex items-center gap-8 cursor-pointer transition-colors ${
                        isSelected ? selectedBg : `${tBg} ${tHover}`
                      }`}
                    >
                      <div className={`w-5 h-5 rounded-full border-[1.5px] flex items-center justify-center shrink-0 transition-colors ${
                        isSelected ? 'border-blue-600' : (isDarkMode ? 'border-slate-600' : 'border-gray-300')
                      }`}>
                        {isSelected && <div className="w-2.5 h-2.5 bg-blue-600 rounded-full"/>}
                      </div>
                      <span className={`text-[17px] leading-relaxed ${optionTextClass}`}>{opt}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* CODING VIEW (Draggable Split Layout) */
            <div className="flex flex-1 overflow-hidden relative">
              
              {/* Problem Panel */}
              <div style={{ width: `${problemWidth}%` }} className={`p-8 overflow-y-auto ${tBg} shrink-0 scrollbar-hide border-r ${tBorder}`}>
                <div className="flex justify-between items-start mb-6">
                  <h2 className={`text-2xl font-semibold ${tTextStrong} tracking-tight pr-4`}>{currentQuestion.title}</h2>
                  <button 
                    onClick={toggleMarkForReview}
                    title="Mark to Visit Later"
                    className={`shrink-0 px-3 py-1.5 rounded font-semibold flex items-center gap-2 text-[13px] ${markButtonStyling}`}
                  >
                    <Bookmark size={15} fill={markedForReview[currentQuestion.id] ? "currentColor" : "none"} strokeWidth={markedForReview[currentQuestion.id] ? 0 : 2}/>
                    {markedForReview[currentQuestion.id] ? 'Marked' : 'Mark'}
                  </button>
                </div>

                <div className={`mb-8 whitespace-pre-wrap leading-relaxed ${tText} text-[15px]`}>
                  {currentQuestion.problemStatement}
                </div>
                
                <div className="space-y-6">
                  <div>
                    <h4 className={`font-semibold mb-2 ${tTextStrong} text-[15px]`}>Input Format</h4>
                    <div className={`p-4 ${tPanel} rounded border ${tBorder} text-[14px] whitespace-pre-wrap ${tText} leading-relaxed`}>{currentQuestion.inputFormat}</div>
                  </div>
                  
                  <div>
                    <h4 className={`font-semibold mb-2 ${tTextStrong} text-[15px]`}>Output Format</h4>
                    <div className={`p-4 ${tPanel} rounded border ${tBorder} text-[14px] whitespace-pre-wrap ${tText} leading-relaxed`}>{currentQuestion.outputFormat}</div>
                  </div>
                  
                  <div>
                    <h4 className={`font-semibold mb-2 ${tTextStrong} text-[15px]`}>Constraints</h4>
                    <div className={`p-4 ${tPanel} rounded border ${tBorder} text-[14px] font-mono whitespace-pre-wrap ${tTextStrong}`}>{currentQuestion.constraints}</div>
                  </div>

                  <div>
                    <h4 className={`font-semibold mb-3 ${tTextStrong} text-[15px]`}>Sample Case</h4>
                    {currentQuestion.sampleCases.map((tc, idx) => (
                      <div key={idx} className={`border ${tBorder} rounded overflow-hidden`}>
                        <div className={`${isDarkMode ? 'bg-slate-800 text-slate-400' : 'bg-gray-100/70 text-gray-600'} px-4 py-2 text-xs font-semibold uppercase tracking-wider`}>Input</div>
                        <div className={`px-4 py-3 font-mono text-[14px] ${tBg} ${tTextStrong}`}>{tc.input}</div>
                        <div className={`${isDarkMode ? 'bg-slate-800 text-slate-400 border-slate-700' : 'bg-gray-100/70 text-gray-600 border-gray-200'} px-4 py-2 text-xs font-semibold uppercase tracking-wider border-t`}>Expected Output</div>
                        <div className={`px-4 py-3 font-mono text-[14px] ${tBg} ${tTextStrong}`}>{tc.output}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Vertical Drag Resizer */}
              <div 
                onMouseDown={() => setIsDraggingVertical(true)}
                className={`w-[6px] -ml-[3px] cursor-col-resize shrink-0 transition-colors z-20 hover:bg-blue-500/30 ${isDraggingVertical ? 'bg-blue-500/50' : 'bg-transparent'}`}
              >
              </div>

              {/* Editor + Terminal Panel */}
              <div className="flex-1 flex flex-col bg-[#1e1e1e] min-w-[200px] relative">
                <div className="bg-[#252526] px-4 py-2 flex justify-between items-center border-b border-[#333] z-10">
                  <div className="flex items-center gap-3">
                    <span className="text-[11px] font-semibold tracking-widest text-gray-400 uppercase">Editor</span>
                  </div>
                  <div className="flex items-center gap-4">
                    <button 
                      onClick={handleResetCode} 
                      className="text-gray-400 hover:text-white transition-colors flex items-center gap-2 text-[12px] font-medium"
                      title="Reset code to default template"
                    >
                      <RotateCcw size={14} /> Reset
                    </button>
                    <select 
                      value={codeLanguage} 
                      onChange={e => setCodeLanguage(e.target.value)}
                      className="bg-[#3c3c3c] hover:bg-[#4c4c4c] text-gray-200 border border-[#444] px-3 py-1 rounded text-[13px] outline-none font-medium cursor-pointer transition-colors"
                    >
                      <option value="javascript">JavaScript</option>
                      <option value="python">Python</option>
                      <option value="cpp">C++</option>
                      <option value="java">Java</option>
                    </select>
                  </div>
                </div>
                
                <div className="flex-1 relative">
                  <Editor
                    height="100%"
                    theme="vs-dark"
                    language={codeLanguage}
                    value={codingAnswers[currentQuestion.id] !== undefined ? codingAnswers[currentQuestion.id] : DEFAULT_TEMPLATES[codeLanguage]}
                    onChange={handleCodeChange}
                    options={{ 
                      minimap: { enabled: false }, 
                      fontSize: 15,
                      lineHeight: 24,
                      padding: { top: 20, bottom: 20 },
                      fontFamily: "'JetBrains Mono', 'Fira Code', 'Cascadia Code', Consolas, monospace",
                      scrollBeyondLastLine: false,
                      roundedSelection: true,
                      autoIndent: "full",
                      formatOnPaste: true,
                      formatOnType: true,
                      quickSuggestions: { other: true, comments: true, strings: true },
                      suggestOnTriggerCharacters: true,
                      acceptSuggestionOnEnter: "smart",
                      tabCompletion: "on",
                      wordBasedSuggestions: true,
                      snippetSuggestions: "inline",
                      cursorSmoothCaretAnimation: "on",
                      cursorBlinking: "smooth",
                      fontLigatures: true,
                      bracketPairColorization: { enabled: false },
                      guides: { bracketPairs: false, indentation: true },
                      matchBrackets: "never",
                      colorDecorators: true,
                      suggest: {
                        showIcons: true,
                        showSnippets: true,
                        showWords: true,
                        showColors: true,
                        showFiles: false,
                      }
                    }}
                  />
                </div>

                {/* Horizontal Drag Resizer */}
                <div 
                  onMouseDown={() => setIsDraggingHorizontal(true)}
                  className={`h-[4px] -mt-[2px] cursor-row-resize shrink-0 transition-colors z-20 hover:bg-blue-500/30 ${isDraggingHorizontal ? 'bg-blue-500/50' : 'bg-[#111]'}`}
                />

                {/* Simulated Terminal */}
                <div style={{ height: `${terminalHeight}px` }} className="bg-[#1e1e1e] flex flex-col shrink-0 relative">
                  <div className="px-4 py-2.5 bg-[#252526] border-t border-b border-[#333] flex justify-between items-center absolute inset-x-0 top-0 z-10">
                    <span className="text-gray-400 text-[11px] font-semibold uppercase tracking-widest flex items-center gap-2">
                       Console
                    </span>
                    <div className="flex gap-2">
                      <button onClick={handleRunCode} disabled={isRunningCode} className="bg-transparent text-gray-300 border border-[#555] hover:bg-[#2d2d30] px-3 py-1 rounded-[4px] text-[13px] font-medium flex items-center gap-2 transition-colors outline-none cursor-pointer disabled:opacity-50">
                        <Play size={12} fill={isRunningCode ? "#999" :"#fff"} strokeWidth={0}/> Run
                      </button>
                      <button onClick={handleSubmitCode} disabled={isRunningCode} className="bg-blue-600 text-white hover:bg-blue-500 border border-blue-500 px-3 py-1 rounded-[4px] text-[13px] font-medium flex items-center gap-2 transition-colors outline-none cursor-pointer disabled:opacity-50">
                        <UploadCloud size={14} strokeWidth={2}/> Submit
                      </button>
                    </div>
                  </div>
                  <div className="p-4 pt-14 text-green-400 font-mono text-[13px] overflow-y-auto flex-1 whitespace-pre-wrap leading-relaxed selection:bg-green-900">
                    {mockConsoleOutput || (
                      <span className="text-gray-500 font-mono flex items-center gap-2">&gt; System initialized...</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Bottom Navigation Ribbon - Minimalist Standard Buttons */}
          <div className={`px-8 py-4 ${tBg} border-t ${tBorder} flex justify-between items-center z-10 shrink-0`}>
            <div className="flex gap-4 items-center">
              <button 
                onClick={handlePrev} 
                disabled={currentSectionIndex === 0 && currentQuestionIndex === 0} 
                className={`flex items-center gap-2 font-medium px-4 py-2 rounded-lg transition-colors hover:bg-gray-100 disabled:opacity-30 disabled:pointer-events-none text-[15px] ${isDarkMode ? 'text-slate-300 hover:bg-slate-800' : 'text-gray-600'}`}
              >
                <ChevronLeft size={18} strokeWidth={2}/> Previous
              </button>

              <button 
                onClick={handleClearResponse}
                className={`font-medium px-4 py-2 rounded-lg transition-colors hover:bg-gray-100 text-[15px] ${isDarkMode ? 'text-slate-300 hover:bg-slate-800' : 'text-gray-600'}`}
              >
                Clear Response
              </button>
            </div>
            
            <button 
              onClick={handleNext} 
                disabled={currentSectionIndex === activeTest.sections.length - 1 && currentQuestionIndex === currentSection.questions.length - 1} 
              className={`flex items-center gap-2 font-semibold px-6 py-2 rounded-lg transition-colors disabled:opacity-30 disabled:pointer-events-none text-[15px] ${isDarkMode ? 'text-blue-400 bg-blue-900/20 hover:bg-blue-900/40' : 'text-blue-700 bg-blue-50 hover:bg-blue-100'}`}
            >
              Next <ChevronRight size={18} strokeWidth={2.5}/>
            </button>
          </div>
        </main>

        {/* Right Sidebar Question Palette (Collapsible and Draggable) */}
        {isSidebarOpen && (
          <>
            {/* Horizontal Drag Resizer for Palette */}
            <div 
              onMouseDown={() => setIsDraggingPalette(true)}
              className={`w-[6px] -ml-[3px] cursor-col-resize shrink-0 transition-colors z-30 hover:bg-blue-500/30 ${isDraggingPalette ? 'bg-blue-500/50' : 'bg-transparent'}`}
            />
            
            <aside style={{ width: `${paletteWidth}px` }} className={`${tBg} border-l ${tBorder} flex flex-col shrink-0 z-20`}>
              {/* Sidebar header with collapse right inline */}
              <div className={`h-[64px] px-5 flex justify-between items-center border-b ${tBorder} ${tBg}`}>
              <h3 className={`text-[14px] font-semibold flex items-center gap-2.5 ${tTextStrong}`}>
                 QUESTION PALETTE
              </h3>
              <button 
                onClick={() => setIsSidebarOpen(false)} 
                className={`p-1 rounded cursor-pointer transition-colors ${isDarkMode ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-gray-100 text-gray-500'}`}
                title="Close Palette"
              >
                <PanelRightClose size={20} strokeWidth={2} />
              </button>
            </div>
            
            <div className="p-6 flex-1 overflow-y-auto">
              {activeTest.sections.map((sec, sIdx) => (
                <div key={sec.id} className="mb-8 last:mb-0">
                  <h4 className={`text-[11px] font-bold ${tTextMuted} mb-4 uppercase tracking-widest`}>{sec.title}</h4>
                  <div className="flex flex-wrap gap-2.5">
                    {sec.questions.map((q, qIdx) => {
                      const isCurrent = sIdx === currentSectionIndex && qIdx === currentQuestionIndex;
                      const isMarked = markedForReview[q.id];
                      let isAttempted = false;
                      if (sec.type === 'MCQ' && mcqAnswers[q.id] !== undefined) isAttempted = true;
                      if (sec.type === 'CODING' && codingAnswers[q.id] && codingAnswers[q.id].trim().length > 0) isAttempted = true;

                      const btnClassUnattempted = isDarkMode ? 'bg-slate-800 text-slate-300 border-slate-600 hover:border-slate-500' : 'bg-white text-gray-600 border-gray-300 hover:border-gray-400 hover:bg-gray-50';

                      const baseBg = isMarked
                        ? 'bg-amber-500 text-white border-amber-500 shadow-none'
                        : isAttempted 
                          ? 'bg-emerald-500 text-white border-emerald-500' 
                          : btnClassUnattempted;

                      const currentRing = isCurrent ? `ring-2 ring-blue-600 ring-offset-2 ${isDarkMode ? 'ring-offset-slate-900' : 'ring-offset-white'} z-10` : '';

                      return (
                        <button
                          key={q.id}
                          onClick={() => jumpToQuestion(sIdx, qIdx)}
                          className={`flex aspect-square w-11 h-11 shrink-0 items-center justify-center rounded-full text-[14px] font-semibold cursor-pointer border transition-all ${baseBg} ${currentRing}`}
                        >
                          {qIdx + 1}
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* 2x2 Grid Legend */}
            <div className={`p-6 border-t ${tBorder} ${tPanel} text-[13px] ${tText} grid grid-cols-2 gap-y-4 gap-x-2`}>
              <div className="flex items-center gap-3">
                <div className="w-3.5 h-3.5 rounded-full bg-emerald-500 shrink-0"></div> 
                <span className="font-medium">Attempted</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-3.5 h-3.5 rounded-full bg-amber-500 shrink-0"></div> 
                <span className="font-medium whitespace-nowrap">Marked for Review</span>
              </div>
              <div className="flex items-center gap-3">
                <div className={`w-3.5 h-3.5 rounded-full border shrink-0 ${isDarkMode ? 'bg-slate-800 border-slate-500' : 'bg-white border-gray-300'}`}></div> 
                <span className="font-medium">Unattempted</span>
              </div>
              <div className="flex items-center gap-3">
                <div className={`w-3.5 h-3.5 rounded-full border shrink-0 ${isDarkMode ? 'bg-slate-800 border-slate-500 ring-offset-slate-800' : 'bg-white border-gray-300 ring-offset-gray-50'} ring-2 ring-offset-1 ring-blue-600`}></div> 
                <span className="font-medium">Current</span>
              </div>
            </div>
          </aside>
          </>
        )}
      </div>

      {/* Submit Confirmation Modal */}
      {isSubmitModalOpen && (
        <div className="fixed inset-0 bg-gray-900/60 backdrop-blur-[2px] flex items-center justify-center z-50 p-4">
          <div className={`${isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-gray-200'} max-w-md w-full p-8 rounded-xl shadow-xl text-center border`}>
            <AlertCircle size={48} className={`${isDarkMode ? 'text-slate-500' : 'text-gray-400'} mx-auto mb-4`} strokeWidth={1.5} />
            <h3 className={`text-xl font-semibold mb-2 ${tTextStrong}`}>Submit Assessment?</h3>
            <p className={`${tTextMuted} mb-8 text-[15px] leading-relaxed`}>
              You have <span className={`font-semibold ${tTextStrong}`}>{calcStats().unattempted} unattempted</span> questions remaining. Are you sure you want to finalize your submission?
            </p>
            <div className="flex gap-3">
              <button 
                className={`flex-1 px-4 py-2.5 rounded border font-medium transition-colors outline-none focus:ring-2 ${isDarkMode ? 'border-slate-600 text-slate-300 hover:bg-slate-700 focus:ring-slate-700' : 'border-gray-300 text-gray-700 hover:bg-gray-50 focus:ring-gray-100'}`} 
                onClick={() => setIsSubmitModalOpen(false)}
              >
                Continue Test
              </button>
              <button 
                className="flex-1 px-4 py-2.5 rounded bg-blue-600 text-white font-medium hover:bg-blue-700 border border-blue-700 transition-colors focus:ring-2 focus:ring-blue-500/50 outline-none" 
                onClick={handleFinalSubmit}
              >
                Yes, Submit
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Strict Full-Screen Enforcement Overlay */}
      {!isFullScreenActive && examStarted && !isFinished && !resultOnlyMode && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-md flex items-center justify-center z-[100] p-4">
          <div className="max-w-md w-full p-8 rounded-2xl bg-white shadow-2xl text-center border border-rose-100 animate-in zoom-in-95 duration-300">
            <div className="w-20 h-20 bg-rose-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <AlertCircle size={40} className="text-rose-600" />
            </div>
            <h3 className="text-2xl font-bold mb-3 text-slate-800">Test requires full-screen</h3>
            <p className="text-slate-600 mb-8 text-[15px] leading-relaxed">
              ⚠️ You exited full-screen mode. Please return to full-screen to continue your assessment.
            </p>
            <button 
              className="w-full px-6 py-3.5 rounded-xl bg-slate-900 text-white font-bold hover:bg-black transition-colors focus:ring-4 focus:ring-slate-200 outline-none shadow-lg shadow-slate-900/20" 
              onClick={() => document.documentElement.requestFullscreen().catch(err => console.error(err))}
            >
              Enter Full Screen
            </button>
          </div>
        </div>
      )}

      {/* Strict Tab Switch Notification Overlay */}
      {showTabWarningModal && examStarted && !isFinished && !resultOnlyMode && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-md flex items-center justify-center z-[90] p-4">
          <div className="max-w-md w-full p-8 rounded-2xl bg-white shadow-2xl text-center border border-amber-200 animate-in slide-in-from-bottom-8 duration-300">
            <div className="w-20 h-20 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <AlertCircle size={40} className="text-amber-600" />
            </div>
            <h3 className="text-2xl font-bold mb-3 text-slate-800">Tab Switch Detected</h3>
            <p className="text-slate-600 mb-6 text-[15px] leading-relaxed">
              You switched tabs or minimized the window during the test. This is a strict violation of the rules.
            </p>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 mb-8 flex justify-between items-center text-sm">
              <span className="font-semibold text-slate-700">Violations: <span className="text-rose-600">{tabWarningCount}</span></span>
              <span className="font-semibold text-slate-700">Remaining: <span className="text-emerald-600">{MAX_TAB_WARNINGS - tabWarningCount}</span></span>
            </div>
            <button 
              className="w-full px-6 py-3.5 rounded-xl bg-amber-500 text-white font-bold hover:bg-amber-600 transition-colors focus:ring-4 focus:ring-amber-200 outline-none shadow-lg shadow-amber-500/20" 
              onClick={() => setShowTabWarningModal(false)}
            >
              Continue Test
            </button>
          </div>
        </div>
      )}
    </div>
  );
};


export default TestInterface;
