import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { 
    FileText, HelpCircle, Settings, Calendar, Users, 
    Eye, Save, CheckCircle, PlusCircle, Trash2, AlertCircle, ArrowLeft,
    Code, List, ChevronDown, Check, Clock
} from 'lucide-react';

const IST_OFFSET_MINUTES = 330;

const toISTInputValue = (dateLike) => {
    if (!dateLike) return '';
    const date = new Date(dateLike);
    if (Number.isNaN(date.getTime())) return '';
    const istDate = new Date(date.getTime() + IST_OFFSET_MINUTES * 60000);
    return istDate.toISOString().slice(0, 16);
};

const istInputToUTCISOString = (value) => {
    if (!value) return null;
    const date = new Date(`${value}:00+05:30`);
    if (Number.isNaN(date.getTime())) return null;
    return date.toISOString();
};

const getImmediateWindowInIST = (durationMinutes) => {
    const now = new Date();
    const end = new Date(now.getTime() + (Number(durationMinutes) || 60) * 60000);
    return {
        startDate: toISTInputValue(now),
        endDate: toISTInputValue(end),
    };
};

const ALL_PHASES = [
    { id: 1, label: 'Basic Info', icon: <FileText size={18} /> },
    { id: 2, label: 'Questions', icon: <HelpCircle size={18} /> },
    { id: 3, label: 'Security', icon: <Settings size={18} /> },
    { id: 4, label: 'Schedule', icon: <Calendar size={18} /> },
    { id: 5, label: 'Users', icon: <Users size={18} /> },
    { id: 6, label: 'Preview', icon: <Eye size={18} /> },
    { id: 7, label: 'Launch', icon: <Save size={18} /> }
];

const TestBuilder = ({ existingTestId = null, onBack }) => {
    const [currentPhase, setCurrentPhase] = useState(1);
    const [testId, setTestId] = useState(existingTestId);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [isLive, setIsLive] = useState(false);
    const [isCancelled, setIsCancelled] = useState(false);

    // Phase 1: Basic Info
    const [basicInfo, setBasicInfo] = useState({
        title: '', description: '', duration: 60
    });

    // Phase 2: Questions
    const [testType, setTestType] = useState('MCQ'); 
    const [questions, setQuestions] = useState([]);
    
    // Q-Builder Temp State
    const [qType, setQType] = useState('MCQ');
    const [qText, setQText] = useState('');
    const [qOption1, setQOption1] = useState('');
    const [qOption2, setQOption2] = useState('');
    const [qOption3, setQOption3] = useState('');
    const [qOption4, setQOption4] = useState('');
    const [qCorrect, setQCorrect] = useState('1');
    const [qMarks, setQMarks] = useState(10);
    const [codingQuestionTitle, setCodingQuestionTitle] = useState('');
    const [pStatement, setPStatement] = useState('');
    const [constraints, setConstraints] = useState('');
    const [shownCasesDraft, setShownCasesDraft] = useState([{ input: '', expectedOutput: '' }]);
    const [hiddenCasesDraft, setHiddenCasesDraft] = useState([{ input: '', expectedOutput: '' }]);

    // UI state for Q-Builder
    const [showQuestionForm, setShowQuestionForm] = useState(false);

    // Phase 3: Configuration
    const [config, setConfig] = useState({
        tabSwitchingPolicy: 'RESTRICTED',
        webcamProctoring: false,
        microphoneProctoring: false,
        shuffleQuestions: false,
        autoSubmit: true
    });

    // Phase 4: Scheduling
    const [schedule, setSchedule] = useState({
        mode: 'IMMEDIATE',
        startDate: '', endDate: '', timeWindow: ''
    });

    // Phase 5: Target Users
    const [allUsers, setAllUsers] = useState([]);
    const [selectedUsers, setSelectedUsers] = useState([]);

    // Derived Validation Stats
    const totalMarksAccumulated = questions.reduce((sum, q) => sum + Number(q.marks), 0);
    const questionsAdded = questions.length;

    const currentPhases = isLive ? ALL_PHASES.filter(p => p.id !== 7) : ALL_PHASES;
    const maxPhase = currentPhases.length;

    useEffect(() => {
        const fetchUsers = async () => {
            try {
                const res = await axios.get('http://localhost:5000/api/users');
                setAllUsers(res.data.users);
            } catch (err) {
                console.error('Failed to fetch users', err);
            }
        };
        fetchUsers();

        if (existingTestId) {
            loadExistingTest(existingTestId);
        }
    }, [existingTestId]);

    const loadExistingTest = async (id) => {
        setLoading(true);
        try {
            const res = await axios.get(`http://localhost:5000/api/tests/${id}`);
            const t = res.data;
            
            setIsLive(t.status === 'PUBLISHED' || t.status === 'CANCELLED');
            setIsCancelled(t.status === 'CANCELLED');
            setBasicInfo({
                title: t.title || '', description: t.description || '', 
                duration: t.duration || 60
            });
            setTestType(t.testType || 'MCQ');
            setConfig({
                tabSwitchingPolicy: t.tabSwitchingPolicy || 'RESTRICTED',
                webcamProctoring: !!t.webcamProctoring,
                microphoneProctoring: !!t.microphoneProctoring,
                shuffleQuestions: !!t.shuffleQuestions,
                autoSubmit: t.autoSubmit !== false
            });

            const sDate = toISTInputValue(t.startDate);
            const eDate = toISTInputValue(t.endDate);
            setSchedule({
                mode: sDate ? 'SCHEDULED' : 'IMMEDIATE',
                startDate: sDate,
                endDate: eDate,
                timeWindow: t.timeWindow || ''
            });
            setSelectedUsers(t.assignments ? t.assignments.map(a => a.userId) : []);
            
            if (t.questions) {
                setQuestions(t.questions.map(q => {
                    const parsedOptions = q.options ? JSON.parse(q.options) : [];
                    const parsedTcs = q.sampleTestCases ? JSON.parse(q.sampleTestCases) : [{input: '', expectedOutput: ''}];
                    let parsedHidden = [];
                    try {
                        parsedHidden = q.hiddenTestCases ? JSON.parse(q.hiddenTestCases) : [];
                    } catch {
                        parsedHidden = [];
                    }
                    return {
                        type: q.type,
                        marks: q.marks,
                        questionText: q.questionText,
                        options: parsedOptions,
                        correctAnswer: q.correctAnswer,
                        problemStatement: q.problemStatement,
                        constraints: q.constraints,
                        sampleTestCases: parsedTcs,
                        hiddenTestCases: parsedHidden
                    };
                }));
            }

        } catch (err) {
            setError('Failed to load existing test data.');
        } finally {
            setLoading(false);
        }
    };

    const handleNext = () => {
        setError('');
        const nextPhase = currentPhase + 1;
        setCurrentPhase(nextPhase);
        setShowQuestionForm(false);
    };

    const handlePhaseJump = (phaseId) => {
        if (phaseId > 6 && currentPhase < 7) return; // Prevent jumping directly to Phase 7 (success)
        setError('');
        setCurrentPhase(phaseId);
        setShowQuestionForm(false);
    };

    const handleCompleteSetup = async () => {
        setError('');
        
        // Final Validations
        if (!basicInfo.title || !basicInfo.duration) {
            setCurrentPhase(1);
            return setError('Title and Duration are required in Phase 1.');
        }
        if (Number(basicInfo.duration) <= 0) {
            setCurrentPhase(1);
            return setError('Duration must be a positive number.');
        }
        if (questionsAdded === 0) {
            setCurrentPhase(2);
            return setError('Please add at least one question.');
        }
        if (schedule.mode === 'SCHEDULED') {
            if (!schedule.startDate || !schedule.endDate) {
                setCurrentPhase(4);
                return setError('Start and End time are required for scheduled tests.');
            }
            if (new Date(schedule.endDate) <= new Date(schedule.startDate)) {
                setCurrentPhase(4);
                return setError('End Date & Time must be strictly after Start Date & Time');
            }
            if (new Date(schedule.startDate) <= new Date() && !isLive && !testId) {
                setCurrentPhase(4);
                return setError('Scheduled start time must be in the future.');
            }
        }

        setLoading(true);
        try {
            // 1. Save Test Config, Schedule, Basic Info
            const payload = {
                ...basicInfo, 
                testType,
                ...config, screenSharing: false,
                ...(schedule.mode === 'IMMEDIATE' 
                    ? { startDate: null, endDate: null, timeWindow: schedule.timeWindow }
                    : {
                        startDate: istInputToUTCISOString(schedule.startDate),
                        endDate: istInputToUTCISOString(schedule.endDate),
                        timeWindow: schedule.timeWindow
                    }
                )
            };

            let currentTestId = testId;
            if (!currentTestId) {
                const res = await axios.post('http://localhost:5000/api/tests', payload);
                currentTestId = res.data.test.id;
                setTestId(currentTestId);
            } else {
                await axios.put(`http://localhost:5000/api/tests/${currentTestId}`, payload);
            }

            // 2. Save Questions & Users
            if (!isLive) {
                await axios.post(`http://localhost:5000/api/tests/${currentTestId}/questions`, { questions });
                await axios.post(`http://localhost:5000/api/tests/${currentTestId}/assign`, { userIds: selectedUsers });
            }

            setCurrentPhase(7); // Jump to success phase
        } catch (err) {
            console.error('Save test error', err);
            setError(err.response?.data?.message || 'Error saving test');
        } finally {
            setLoading(false);
        }
    };

    const handleAddQuestion = () => {
        const addedMarks = Number(qMarks);
        if (isNaN(addedMarks) || addedMarks <= 0) {
            return setError("Marks must be a positive number greater than 0.");
        }

        if (qType === 'MCQ') {
            if (!qText || !qOption1 || !qOption2 || !qCorrect) return setError("Fill MCQ required fields");
            setQuestions([...questions, {
                type: 'MCQ', questionText: qText,
                options: [qOption1, qOption2, qOption3, qOption4].filter(Boolean),
                correctAnswer: qCorrect, marks: addedMarks
            }]);
            setQText(''); setQOption1(''); setQOption2(''); setQOption3(''); setQOption4(''); setQCorrect('1');
        } else {
            if (!codingQuestionTitle.trim()) return setError("Coding question title is required");
            if (!pStatement) return setError("Problem statement is required");

            const normalizedShown = shownCasesDraft
                .filter((tc) => tc.input.trim().length > 0 || tc.expectedOutput.trim().length > 0)
                .map((tc) => ({ input: tc.input, expectedOutput: tc.expectedOutput }));

            const normalizedHidden = hiddenCasesDraft
                .filter((tc) => tc.input.trim().length > 0 || tc.expectedOutput.trim().length > 0)
                .map((tc) => ({ input: tc.input, expectedOutput: tc.expectedOutput }));

            if (normalizedShown.length === 0) {
                return setError("At least one shown test case is required for coding questions.");
            }

            setQuestions([...questions, {
                type: 'CODING', questionText: codingQuestionTitle.trim(), problemStatement: pStatement,
                sampleTestCases: normalizedShown,
                hiddenTestCases: normalizedHidden,
                constraints, marks: addedMarks
            }]);
            setCodingQuestionTitle('');
            setPStatement(''); setConstraints('');
            setShownCasesDraft([{ input: '', expectedOutput: '' }]);
            setHiddenCasesDraft([{ input: '', expectedOutput: '' }]);
        }
        
        setError('');
        setShowQuestionForm(false);
    };

    const updateDraftCase = (setter, cases, idx, key, value) => {
        const next = [...cases];
        next[idx] = { ...next[idx], [key]: value };
        setter(next);
    };

    const addDraftCase = (setter, cases) => {
        setter([...cases, { input: '', expectedOutput: '' }]);
    };

    const removeDraftCase = (setter, cases, idx) => {
        if (cases.length === 1) {
            setter([{ input: '', expectedOutput: '' }]);
            return;
        }
        setter(cases.filter((_, i) => i !== idx));
    };

    const removeQuestion = (idx) => {
        if (isLive) return;
        setQuestions(questions.filter((_, i) => i !== idx));
    };
    
    const toggleUser = (id) => {
        if (isLive) return;
        setSelectedUsers(prev => prev.includes(id) ? prev.filter(u => u !== id) : [...prev, id]);
    };

    const handleStartDateChange = (e) => {
        const newStart = e.target.value;
        if (!newStart) {
            setSchedule({ ...schedule, startDate: '' });
            return;
        }

        const startD = new Date(newStart);
        const durationMins = Number(basicInfo.duration) || 60;
        const endD = new Date(startD.getTime() + durationMins * 60000);
        
        const localEndISO = toISTInputValue(endD);

        setSchedule({ ...schedule, startDate: newStart, endDate: localEndISO });
    };

    return (
        <div className="flex bg-white rounded-2xl border border-slate-200 shadow-sm min-h-[700px] h-[calc(100vh-140px)] overflow-hidden">
            
            {/* Sidebar Stepper */}
            <div className="w-72 bg-[#FAFAFA] border-r border-slate-200/80 shrink-0 flex flex-col z-10 hidden md:flex">
                <div className="p-6 border-b border-slate-200/60 pb-8">
                    <button 
                        onClick={onBack} 
                        className="inline-flex items-center text-sm font-medium text-slate-500 hover:text-slate-800 transition-colors mb-6 group"
                    >
                        <ArrowLeft size={16} className="mr-2 group-hover:-translate-x-1 transition-transform" /> Back to Dashboard
                    </button>
                    <h2 className="font-bold text-xl text-slate-800 flex flex-col gap-1">
                        Test Configuration
                        {isLive && (
                            <span className={`inline-block mt-1 w-fit text-xs px-2 py-0.5 rounded uppercase tracking-wider ${isCancelled ? 'bg-rose-100 text-rose-600' : 'bg-red-100 text-red-600'}`}>
                                {isCancelled ? 'CANCELLED / LOCKED' : 'LOCKED / LIVE'}
                            </span>
                        )}
                    </h2>
                </div>
                
                <div className="flex-1 overflow-y-auto p-4 space-y-1.5 scrollbar-hide">
                    {currentPhases.map((phase, idx) => {
                        const isActive = currentPhase === phase.id;
                        const isPast = currentPhase > phase.id;
                        const isDisabled = phase.id > currentPhase;

                        return (
                            <button 
                                key={phase.id} 
                                onClick={() => handlePhaseJump(phase.id)}
                                disabled={isDisabled}
                                className={`w-full flex items-center justify-between p-3 rounded-xl transition-all text-left ${
                                    isActive 
                                        ? 'bg-white shadow-[0_2px_12px_rgba(0,0,0,0.04)] border border-slate-200/80 text-indigo-700' 
                                        : isPast 
                                            ? 'hover:bg-slate-100 text-slate-600 cursor-pointer border border-transparent' 
                                            : 'text-slate-400 opacity-60 cursor-not-allowed border border-transparent'
                                }`}
                            >
                                <div className="flex items-center gap-3">
                                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                                        isActive ? 'bg-indigo-50 text-indigo-600' : 
                                        isPast ? 'bg-emerald-50 text-emerald-500' : 
                                        'bg-slate-100 text-slate-400'
                                    }`}>
                                        {isPast ? <CheckCircle size={16} className="text-emerald-500" /> : phase.icon}
                                    </div>
                                    <div>
                                        <div className={`text-xs font-semibold uppercase tracking-wider mb-0.5 ${isActive ? 'text-indigo-400' : isPast ? 'text-emerald-400' : 'text-slate-400'}`}>Step {idx + 1}</div>
                                        <div className={`text-sm font-medium ${isActive ? 'text-indigo-900' : 'text-inherit'}`}>{phase.label}</div>
                                    </div>
                                </div>
                            </button>
                        )
                    })}
                </div>
            </div>

            {/* Main Content Area */}
            <div className="flex-1 flex flex-col bg-white overflow-hidden relative">
                
                {/* Header Mobile - Only visible on small screens */}
                <div className="md:hidden p-4 border-b border-slate-200 flex items-center justify-between bg-white z-10">
                    <button onClick={onBack} className="p-2"><ArrowLeft size={20}/></button>
                    <span className="font-semibold text-sm">Step {currentPhase} of {maxPhase}</span>
                </div>

                {/* Content Scrollable Area */}
                <div className="flex-1 overflow-y-auto p-8 lg:p-12">
                    
                    <div className="max-w-3xl mx-auto">
                        <div className="mb-8">
                            <h2 className="text-2xl font-bold text-slate-800">{currentPhases.find(p => p.id === currentPhase)?.label}</h2>
                            <p className="text-slate-500 text-sm mt-1">Configure the details for this section.</p>
                        </div>
                        
                        {error && (
                            <div className="mb-8 p-4 rounded-xl text-sm bg-red-50 text-red-600 border border-red-200/60 flex items-start gap-3">
                                <AlertCircle size={20} className="shrink-0 mt-0.5" />
                                <span>{error}</span>
                            </div>
                        )}

                        {/* PHASE 1: Basic Info */}
                        {currentPhase === 1 && (
                            <div className="space-y-6 animate-in fade-in">
                                <div>
                                    <label className="block text-sm font-semibold mb-2 text-slate-700">Assessment Name <span className="text-red-500">*</span></label>
                                    <input 
                                        disabled={isLive} 
                                        className="w-full px-4 py-3 bg-slate-50/50 border border-slate-200 rounded-xl text-sm transition-all focus:bg-white focus:outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 disabled:opacity-60" 
                                        value={basicInfo.title} 
                                        onChange={e=>setBasicInfo({...basicInfo, title: e.target.value})} 
                                        placeholder="e.g. Senior Frontend React Assessment" 
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-6">
                                    <div>
                                        <label className="block text-sm font-semibold mb-2 text-slate-700">Duration (mins) <span className="text-red-500">*</span></label>
                                        <input 
                                            disabled={isLive} 
                                            type="number" min="1" 
                                            className="w-full px-4 py-3 bg-slate-50/50 border border-slate-200 rounded-xl text-sm transition-all focus:bg-white focus:outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 disabled:opacity-60" 
                                            value={basicInfo.duration} 
                                            onChange={e=>setBasicInfo({...basicInfo, duration: e.target.value})} 
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-semibold mb-2 text-slate-700">Evaluation Type</label>
                                        <div className="relative">
                                            <select 
                                                disabled={isLive} 
                                                className="w-full px-4 py-3 bg-slate-50/50 border border-slate-200 rounded-xl text-sm appearance-none cursor-pointer transition-all focus:bg-white focus:outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 disabled:opacity-60" 
                                                value={testType} 
                                                onChange={e=>setTestType(e.target.value)}
                                            >
                                                <option value="MCQ">Multiple Choice Only</option>
                                                <option value="CODING">Programming Only</option>
                                                <option value="HYBRID">Hybrid (MCQ + Code)</option>
                                            </select>
                                            <ChevronDown size={18} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                        </div>
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold mb-2 text-slate-700">Description (Instructions)</label>
                                    <textarea 
                                        disabled={isLive} 
                                        rows="4" 
                                        className="w-full px-4 py-3 bg-slate-50/50 border border-slate-200 rounded-xl text-sm transition-all focus:bg-white focus:outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 disabled:opacity-60 resize-none" 
                                        value={basicInfo.description} 
                                        onChange={e=>setBasicInfo({...basicInfo, description: e.target.value})}
                                        placeholder="Provide clear instructions for the candidates..."
                                    />
                                </div>
                            </div>
                        )}

                        {/* PHASE 2: Questions */}
                        {currentPhase === 2 && (
                            <div className="space-y-6 relative animate-in fade-in">
                                
                                {/* Stat Bar */}
                                <div className="flex gap-4 p-4 bg-indigo-50 border border-indigo-100 rounded-xl mb-6 items-center">
                                    <div className="flex-1 flex justify-between items-center px-4 border-r border-indigo-200/50">
                                        <span className="text-sm font-medium text-indigo-800">Total Questions</span>
                                        <span className="text-xl font-bold text-indigo-700">{questionsAdded}</span>
                                    </div>
                                    <div className="flex-1 flex justify-between items-center px-4 text-indigo-800">
                                        <span className="text-sm font-medium">Total Marks</span>
                                        <span className="text-xl font-bold text-indigo-700">{totalMarksAccumulated}</span>
                                    </div>
                                    {!isLive && !showQuestionForm && (
                                        <button 
                                            onClick={() => setShowQuestionForm(true)}
                                            className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg flex items-center gap-2 hover:bg-indigo-700 shadow-sm active:scale-95 transition-all"
                                        >
                                            <PlusCircle size={16} /> Add Question
                                        </button>
                                    )}
                                </div>

                                {/* Questions List */}
                                {!showQuestionForm ? (
                                    <div className="space-y-4">
                                        {questions.length === 0 ? (
                                            <div className="text-center py-16 border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
                                                <div className="w-16 h-16 bg-white border border-slate-200 rounded-2xl flex items-center justify-center mx-auto mb-4 text-slate-400">
                                                    <List size={24} />
                                                </div>
                                                <p className="text-slate-600 font-medium mb-1">Your question pool is empty</p>
                                                <p className="text-slate-400 text-sm mb-6">Start building your assessment.</p>
                                                <button 
                                                    disabled={isLive}
                                                    onClick={() => setShowQuestionForm(true)}
                                                    className="inline-flex items-center px-4 py-2 bg-white border border-slate-200 text-slate-700 text-sm font-medium rounded-lg hover:border-indigo-300 hover:text-indigo-600 shadow-sm transition-all disabled:opacity-50"
                                                >
                                                    <PlusCircle size={16} className="mr-2" /> Create First Question
                                                </button>
                                            </div>
                                        ) : (
                                            questions.map((q, i) => (
                                                <div key={i} className="p-5 bg-white border border-slate-200 rounded-xl shadow-sm hover:shadow-md transition-shadow relative group">
                                                    <div className="flex gap-3 items-start mb-2 pr-8">
                                                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider shrink-0 mt-0.5 ${q.type === 'MCQ' ? 'bg-sky-100 text-sky-700' : 'bg-emerald-100 text-emerald-700'}`}>
                                                            {q.type}
                                                        </span>
                                                        <p className="text-sm font-medium text-slate-800 line-clamp-2">
                                                            {q.questionText || q.problemStatement}
                                                        </p>
                                                    </div>
                                                    <div className="flex gap-4 mt-4 text-xs font-medium text-slate-500">
                                                        <span className="flex items-center gap-1"><Check size={14} className="text-emerald-500"/> {q.marks} Marks</span>
                                                        {q.type === 'CODING' && (
                                                            <span className="flex items-center gap-1 border-l border-slate-200 pl-4"><Code size={14} className="text-slate-400"/> {q.sampleTestCases?.length + q.hiddenTestCases?.length} Test Cases</span>
                                                        )}
                                                    </div>
                                                    {!isLive && (
                                                        <button 
                                                            onClick={() => removeQuestion(i)} 
                                                            className="absolute top-4 right-4 p-1.5 text-slate-300 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors opacity-0 group-hover:opacity-100"
                                                        >
                                                            <Trash2 size={16}/>
                                                        </button>
                                                    )}
                                                </div>
                                            ))
                                        )}
                                    </div>
                                ) : (
                                    /* Question Creator Form */
                                    <div className="border border-indigo-200/60 rounded-2xl bg-white shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden animate-in zoom-in-95 duration-200">
                                        <div className="bg-indigo-50/50 p-4 border-b border-indigo-100 flex justify-between items-center content-center">
                                            <h3 className="font-semibold text-indigo-900">Add New Question</h3>
                                            <button onClick={() => setShowQuestionForm(false)} className="text-slate-400 hover:text-slate-600 text-sm font-medium px-2 py-1">Cancel</button>
                                        </div>
                                        <div className="p-6 space-y-6">
                                            <div className="flex gap-4">
                                                {(testType === 'HYBRID') && (
                                                    <div className="flex-1">
                                                        <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Question Type</label>
                                                        <div className="relative">
                                                            <select className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm appearance-none focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" value={qType} onChange={e=>setQType(e.target.value)}>
                                                                <option value="MCQ">Multiple Choice (MCQ)</option>
                                                                <option value="CODING">Programming (Coding)</option>
                                                            </select>
                                                            <ChevronDown size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                                        </div>
                                                    </div>
                                                )}
                                                <div className="w-32">
                                                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Marks</label>
                                                    <input type="number" min="1" className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" value={qMarks} onChange={e=>setQMarks(Math.max(1, e.target.value))}/>
                                                </div>
                                            </div>

                                            {/* MCQ Form */}
                                            {(testType === 'MCQ' || (testType === 'HYBRID' && qType === 'MCQ')) && (
                                                <div className="space-y-5 animate-in fade-in relative">
                                                    <div className="absolute -left-6 top-0 bottom-0 text-slate-200/50 -z-10 text-[100px] font-black leading-none pointer-events-none select-none">M</div>
                                                    <div>
                                                        <label className="block text-sm font-medium text-slate-700 mb-2">Question Text</label>
                                                        <textarea className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 resize-y" rows="3" value={qText} onChange={e=>setQText(e.target.value)} placeholder="What is the output of..." />
                                                    </div>
                                                    <div className="grid grid-cols-2 gap-4">
                                                        {[
                                                            { id: '1', val: qOption1, set: setQOption1, req: true },
                                                            { id: '2', val: qOption2, set: setQOption2, req: true },
                                                            { id: '3', val: qOption3, set: setQOption3, req: false },
                                                            { id: '4', val: qOption4, set: setQOption4, req: false }
                                                        ].map(opt => (
                                                            <div key={opt.id} className="relative group">
                                                                <div className="absolute left-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-md bg-white border border-slate-200 flex items-center justify-center text-xs font-semibold text-slate-400 group-focus-within:bg-indigo-50 group-focus-within:text-indigo-600 group-focus-within:border-indigo-200 transition-colors">{opt.id}</div>
                                                                <input className="w-full pl-12 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 transition-all" value={opt.val} onChange={e=>opt.set(e.target.value)} placeholder={`Option ${opt.id} ${opt.req?'(Required)':'(Optional)'}`}/>
                                                            </div>
                                                        ))}
                                                    </div>
                                                    <div>
                                                        <label className="block text-sm font-medium text-slate-700 mb-2">Correct Option Number</label>
                                                        <select className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" value={qCorrect} onChange={e=>setQCorrect(e.target.value)}>
                                                            <option value="1">Option 1</option>
                                                            <option value="2">Option 2</option>
                                                            <option value="3">Option 3</option>
                                                            <option value="4">Option 4</option>
                                                        </select>
                                                    </div>
                                                </div>
                                            )}

                                            {/* Coding Form */}
                                            {(testType === 'CODING' || (testType === 'HYBRID' && qType === 'CODING')) && (
                                                <div className="space-y-6 animate-in fade-in relative">
                                                    <div className="absolute -left-6 top-0 bottom-0 text-slate-200/50 -z-10 text-[100px] font-black leading-none pointer-events-none select-none">C</div>
                                                    <div>
                                                        <label className="block text-sm font-medium text-slate-700 mb-2">Question Title</label>
                                                        <input className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" value={codingQuestionTitle} onChange={e=>setCodingQuestionTitle(e.target.value)} placeholder="e.g. Two Sum with Hash Map" />
                                                    </div>
                                                    <div>
                                                        <label className="block text-sm font-medium text-slate-700 mb-2">Problem Statement</label>
                                                        <textarea className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 resize-y font-mono" rows="4" value={pStatement} onChange={e=>setPStatement(e.target.value)} placeholder="Write a program to..." />
                                                    </div>
                                                    <div>
                                                        <label className="block text-sm font-medium text-slate-700 mb-2">Constraints</label>
                                                        <textarea className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 resize-y font-mono text-slate-600" rows="2" value={constraints} onChange={e=>setConstraints(e.target.value)} placeholder="1 <= N <= 10^5" />
                                                    </div>

                                                    <div className="space-y-4">
                                                        {/* Shown Test Cases */}
                                                        <div className="border border-slate-200 rounded-xl overflow-hidden">
                                                            <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex justify-between items-center">
                                                                <div>
                                                                    <span className="font-semibold text-sm text-slate-700 block">Sample Test Cases</span>
                                                                    <span className="text-[11px] text-slate-500">Visible to candidates during test</span>
                                                                </div>
                                                                <button type="button" onClick={() => addDraftCase(setShownCasesDraft, shownCasesDraft)} className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors shadow-sm">+ Add Sample</button>
                                                            </div>
                                                            <div className="p-4 bg-white space-y-3">
                                                                {shownCasesDraft.map((tc, idx) => (
                                                                    <div key={`shown_${idx}`} className="flex gap-3 items-start relative group">
                                                                        <div className="flex-1 space-y-2">
                                                                            <textarea rows="2" className="w-full px-3 py-2 bg-slate-50/50 border border-slate-200 rounded-lg text-sm font-mono focus:outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-100" placeholder={`Input ${idx + 1}`} value={tc.input} onChange={(e)=>updateDraftCase(setShownCasesDraft, shownCasesDraft, idx, 'input', e.target.value)} />
                                                                        </div>
                                                                        <div className="flex-1 space-y-2">
                                                                            <textarea rows="2" className="w-full px-3 py-2 bg-slate-50/50 border border-slate-200 rounded-lg text-sm font-mono focus:outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-100" placeholder={`Expected Output ${idx + 1}`} value={tc.expectedOutput} onChange={(e)=>updateDraftCase(setShownCasesDraft, shownCasesDraft, idx, 'expectedOutput', e.target.value)} />
                                                                        </div>
                                                                        <button type="button" onClick={() => removeDraftCase(setShownCasesDraft, shownCasesDraft, idx)} className="mt-1 p-1.5 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-md transition-colors opacity-0 group-hover:opacity-100"><Trash2 size={16}/></button>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </div>

                                                        {/* Hidden Test Cases */}
                                                        <div className="border border-slate-200 rounded-xl overflow-hidden">
                                                            <div className="bg-slate-900 px-4 py-3 flex justify-between items-center">
                                                                <div>
                                                                    <span className="font-semibold text-sm text-white block">Hidden Test Cases</span>
                                                                    <span className="text-[11px] text-slate-400">Used for final evaluation only</span>
                                                                </div>
                                                                <button type="button" onClick={() => addDraftCase(setHiddenCasesDraft, hiddenCasesDraft)} className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white hover:bg-slate-700 transition-colors">+ Add Hidden</button>
                                                            </div>
                                                            <div className="p-4 bg-slate-50 space-y-3">
                                                                {hiddenCasesDraft.map((tc, idx) => (
                                                                    <div key={`hidden_${idx}`} className="flex gap-3 items-start relative group">
                                                                        <div className="flex-1 space-y-2">
                                                                            <textarea rows="2" className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm font-mono focus:outline-none focus:border-slate-400 focus:ring-1 focus:ring-slate-100" placeholder={`Input ${idx + 1}`} value={tc.input} onChange={(e)=>updateDraftCase(setHiddenCasesDraft, hiddenCasesDraft, idx, 'input', e.target.value)} />
                                                                        </div>
                                                                        <div className="flex-1 space-y-2">
                                                                            <textarea rows="2" className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm font-mono focus:outline-none focus:border-slate-400 focus:ring-1 focus:ring-slate-100" placeholder={`Expected Output ${idx + 1}`} value={tc.expectedOutput} onChange={(e)=>updateDraftCase(setHiddenCasesDraft, hiddenCasesDraft, idx, 'expectedOutput', e.target.value)} />
                                                                        </div>
                                                                        <button type="button" onClick={() => removeDraftCase(setHiddenCasesDraft, hiddenCasesDraft, idx)} className="mt-1 p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-md transition-colors opacity-0 group-hover:opacity-100"><Trash2 size={16}/></button>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}

                                            <div className="pt-2 border-t border-slate-100">
                                                <button className="w-full inline-flex items-center justify-center px-6 py-3 rounded-xl font-bold cursor-pointer transition-all border-none text-sm gap-2 bg-slate-900 hover:bg-indigo-600 text-white shadow-md active:scale-[0.99] mt-2" onClick={handleAddQuestion}>
                                                    <Check size={18}/> Push Question to Pool
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* PHASE 3: Security Config */}
                        {currentPhase === 3 && (
                            <div className={`space-y-4 animate-in fade-in ${isLive ? 'opacity-70 pointer-events-none' : ''}`}>
                                <div className="p-5 bg-slate-50/50 border border-slate-200 rounded-2xl hover:border-indigo-200 transition-colors">
                                    <label className="font-semibold text-sm text-slate-800 block mb-1">Tab Switching Policy</label>
                                    <span className="text-xs text-slate-500 block mb-4">Define application behavior when candidates switch tabs or windows.</span>
                                    <div className="relative max-w-sm">
                                        <select
                                            disabled={isLive}
                                            value={config.tabSwitchingPolicy}
                                            onChange={(e) => setConfig({ ...config, tabSwitchingPolicy: e.target.value })}
                                            className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm appearance-none focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                                        >
                                            <option value="ALLOWED">Allowed (No tracking)</option>
                                            <option value="MONITORED">Monitored (Log warnings only)</option>
                                            <option value="RESTRICTED">Restricted (Auto-submit on limit)</option>
                                        </select>
                                        <ChevronDown size={18} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                    </div>
                                </div>

                                {[
                                    { id: 'webcamProctoring', label: 'Webcam Proctoring', desc: 'Require and monitor webcam access during the test' },
                                    { id: 'microphoneProctoring', label: 'Microphone Proctoring', desc: 'Require microphone access for ambient audio monitoring' },
                                    { id: 'shuffleQuestions', label: 'Shuffle Question Order', desc: 'Randomize sequence of questions for each individual candidate' },
                                    { id: 'autoSubmit', label: 'Enforce Time Limits', desc: 'Automatically submit test when the timer expires' },
                                ].map(item => (
                                    <label key={item.id} className={`flex items-start gap-4 p-5 bg-white border border-slate-200 rounded-2xl transition-colors ${isLive ? '' : 'cursor-pointer hover:border-indigo-200 group'}`}>
                                        <div className="relative flex items-start mt-0.5">
                                            <input type="checkbox" id={item.id} disabled={isLive} 
                                                checked={config[item.id]} 
                                                onChange={e => setConfig({ ...config, [item.id]: e.target.checked })}
                                                className="w-5 h-5 rounded-md border-slate-300 text-indigo-600 focus:ring-indigo-500 focus:ring-offset-0 disabled:opacity-50 transition-all cursor-pointer peer"
                                            />
                                        </div>
                                        <div>
                                            <div className="font-semibold text-sm text-slate-800">{item.label}</div>
                                            <span className="text-xs text-slate-500 mt-0.5 block">{item.desc}</span>
                                        </div>
                                    </label>
                                ))}
                            </div>
                        )}

                        {/* PHASE 4: Schedule */}
                        {currentPhase === 4 && (
                            <div className="space-y-6 animate-in fade-in">
                                <div className="bg-indigo-50/50 border border-indigo-100 rounded-2xl p-4 text-xs text-indigo-800 flex items-start gap-2">
                                    <Clock size={16} className="shrink-0 mt-0.5" />
                                    <p>All times are processed in <strong>IST (Asia/Kolkata)</strong>. Immediate assessments can be started by assigned candidates as soon as they log in.</p>
                                </div>
                                
                                <div className="p-5 border border-slate-200 rounded-2xl bg-white">
                                    <label className="block text-sm font-semibold mb-4 text-slate-800">Launch Timeline Mode</label>
                                    <div className="flex flex-col sm:flex-row gap-4 mb-2">
                                        <label className={`flex-1 flex px-4 py-3 rounded-xl border items-center cursor-pointer transition-all ${schedule.mode === 'IMMEDIATE' ? 'border-indigo-600 bg-indigo-50' : 'border-slate-200 bg-slate-50 hover:bg-slate-100'}`}>
                                            <input
                                                disabled={isLive} type="radio" name="scheduleMode"
                                                className="w-4 h-4 text-indigo-600 border-slate-300 focus:ring-indigo-500"
                                                checked={schedule.mode === 'IMMEDIATE'}
                                                onChange={() => {
                                                    const window = getImmediateWindowInIST(basicInfo.duration);
                                                    setSchedule((prev) => ({ ...prev, mode: 'IMMEDIATE', startDate: window.startDate, endDate: window.endDate }));
                                                }}
                                            />
                                            <span className="ml-3 text-sm font-medium text-slate-800">Continuous (Always available)</span>
                                        </label>
                                        <label className={`flex-1 flex px-4 py-3 rounded-xl border items-center cursor-pointer transition-all ${schedule.mode === 'SCHEDULED' ? 'border-indigo-600 bg-indigo-50' : 'border-slate-200 bg-slate-50 hover:bg-slate-100'}`}>
                                            <input
                                                disabled={isLive} type="radio" name="scheduleMode"
                                                className="w-4 h-4 text-indigo-600 border-slate-300 focus:ring-indigo-500"
                                                checked={schedule.mode === 'SCHEDULED'}
                                                onChange={() => setSchedule((prev) => ({ ...prev, mode: 'SCHEDULED' }))}
                                            />
                                            <span className="ml-3 text-sm font-medium text-slate-800">Scheduled Fixed Window</span>
                                        </label>
                                    </div>
                                </div>

                                {schedule.mode === 'SCHEDULED' && (
                                    <div className="grid sm:grid-cols-2 gap-6 animate-in fade-in zoom-in-95 duration-200">
                                        <div>
                                            <label className="block text-xs font-semibold uppercase tracking-wider mb-2 text-slate-500">Access Opens (IST)</label>
                                            <input disabled={isLive} type="datetime-local" className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 disabled:opacity-60" value={schedule.startDate} onChange={handleStartDateChange} />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold uppercase tracking-wider mb-2 text-slate-500">Access Closes (IST)</label>
                                            <input disabled={isLive} type="datetime-local" className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 disabled:opacity-60" value={schedule.endDate} onChange={e=>setSchedule({...schedule, endDate: e.target.value})} />
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* PHASE 5: Users */}
                        {currentPhase === 5 && (
                            <div className="space-y-4 animate-in fade-in">
                                <div className="flex justify-between items-end mb-4">
                                    <div>
                                        <h3 className="font-semibold text-lg text-slate-800">Select Candidates</h3>
                                        <p className="text-xs text-slate-500 mt-1">Assign this assessment to registered users.</p>
                                    </div>
                                    <div className="bg-indigo-100 text-indigo-700 font-bold text-sm px-3 py-1 rounded-full border border-indigo-200">
                                        {selectedUsers.length} selected
                                    </div>
                                </div>

                                <div className="grid sm:grid-cols-2 gap-3 max-h-[350px] overflow-y-auto pr-2 pb-4 scrollbar-hide">
                                    {allUsers.map(u => {
                                        const isSelected = selectedUsers.includes(u.id);
                                        return (
                                        <div key={u.id} className={`flex items-start gap-3 p-4 border rounded-xl transition-all ${isLive ? 'opacity-70 pointer-events-none' : 'cursor-pointer'} ${isSelected ? 'bg-indigo-50 border-indigo-300 shadow-sm' : 'bg-white border-slate-200 hover:border-indigo-200 hover:shadow-sm'}`} onClick={() => toggleUser(u.id)}>
                                            <input type="checkbox" disabled={isLive} checked={isSelected} readOnly className="mt-0.5 w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer pointer-events-none" />
                                            <div>
                                                <span className="block font-medium text-sm text-slate-800 leading-none mb-1.5">{u.name}</span>
                                                <span className="text-[11px] text-slate-500 leading-none">{u.email}</span>
                                            </div>
                                        </div>
                                    )})}
                                    {allUsers.length === 0 && (
                                        <div className="col-span-full text-center py-12 border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50 text-slate-500 text-sm">
                                            No users registered in the system yet.
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* PHASE 6: Preview */}
                        {currentPhase === 6 && (
                            <div className="space-y-6 animate-in fade-in">
                                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6">
                                    <h3 className="font-bold text-slate-800 text-lg mb-4">{basicInfo.title || 'Untitled Assessment'}</h3>
                                    <p className="text-sm text-slate-600 mb-6">{basicInfo.description || 'No description provided.'}</p>
                                    
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-6 border-t border-slate-200/80">
                                        <div>
                                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">Time Limit</span>
                                            <span className="text-sm font-medium text-slate-800 flex items-center gap-1.5"><Clock size={14} className="text-indigo-500"/>{basicInfo.duration} mins</span>
                                        </div>
                                        <div>
                                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">Total Qs</span>
                                            <span className="text-sm font-medium text-slate-800 flex items-center gap-1.5"><HelpCircle size={14} className="text-indigo-500"/>{questionsAdded}</span>
                                        </div>
                                        <div>
                                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">Max Score</span>
                                            <span className="text-sm font-medium text-slate-800 flex items-center gap-1.5"><CheckCircle size={14} className="text-indigo-500"/>{totalMarksAccumulated}</span>
                                        </div>
                                        <div>
                                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">Candidates</span>
                                            <span className="text-sm font-medium text-slate-800 flex items-center gap-1.5"><Users size={14} className="text-indigo-500"/>{selectedUsers.length} User(s)</span>
                                        </div>
                                    </div>
                                </div>

                                <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200">
                                    <h4 className="mb-3 text-emerald-800 font-semibold text-sm flex items-center gap-2"><CheckCircle size={16}/> Readiness Checks Passed</h4>
                                    <ul className="space-y-1.5 text-emerald-700/80 text-xs font-medium pl-6 list-disc">
                                        <li>Core parameters and metadata configured</li>
                                        <li>Evaluation questions successfully validated</li>
                                        <li>Proctoring and scheduling boundaries established</li>
                                    </ul>
                                </div>
                            </div>
                        )}

                        {/* PHASE 7: FINISH */}
                        {currentPhase === 7 && (
                            <div className="text-center py-16 px-4 animate-in zoom-in-95 duration-500 flex flex-col items-center">
                                <div className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-6 relative">
                                    <div className="absolute inset-0 bg-emerald-200 rounded-full animate-ping opacity-20"></div>
                                    <Save size={32} className="text-emerald-600 relative z-10" />
                                </div>
                                <h2 className="text-2xl font-bold mb-3 text-slate-800">Assessment Ready!</h2>
                                <p className="text-slate-500 mb-8 max-w-sm mx-auto text-sm">The assessment has been successfully configured and saved to your drafts. You can activate it from the dashboard.</p>
                                {onBack && (
                                    <button 
                                        className="inline-flex items-center justify-center px-6 py-3 rounded-xl font-semibold transition-all border-none bg-emerald-600 text-white shadow-md shadow-emerald-600/20 hover:bg-emerald-700 active:scale-95" 
                                        onClick={onBack}
                                    >
                                        Return to Dashboard
                                    </button>
                                )}
                            </div>
                        )}
                        
                    </div>
                </div>

                {/* Main Footer Fixed */}
                {currentPhase <= 6 && (
                    <div className="border-t border-slate-200/80 bg-white/80 backdrop-blur-md p-6 shrink-0 z-10">
                        <div className="max-w-3xl mx-auto flex justify-between items-center">
                            <button 
                                className="px-5 py-2.5 rounded-xl font-medium transition-all text-sm border border-slate-200 text-slate-600 hover:bg-slate-50 active:scale-95 disabled:opacity-0" 
                                disabled={currentPhase === 1} 
                                onClick={() => { setCurrentPhase(p => p - 1); setShowQuestionForm(false); }}
                            >
                                Back
                            </button>
                            {currentPhase < maxPhase ? (
                                <button 
                                    className="px-6 py-2.5 rounded-xl font-semibold transition-all border-none text-sm bg-indigo-600 text-white shadow-sm shadow-indigo-600/20 hover:bg-indigo-700 active:scale-95 disabled:opacity-50 disabled:active:scale-100 flex items-center gap-2" 
                                    onClick={handleNext} 
                                    disabled={currentPhase === 2 && showQuestionForm}
                                >
                                    Continue
                                </button>
                            ) : (
                                isLive ? (
                                    <button 
                                        className="px-6 py-2.5 rounded-xl font-bold transition-all border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 active:scale-95" 
                                        onClick={onBack} 
                                    >
                                        Return to Dashboard
                                    </button>
                                ) : (
                                    <button 
                                        className="px-6 py-2.5 rounded-xl font-bold transition-all border-none text-sm bg-slate-900 text-white shadow-md shadow-slate-900/10 hover:bg-black active:scale-95 disabled:opacity-50 disabled:active:scale-100" 
                                        onClick={handleCompleteSetup} 
                                        disabled={loading}
                                    >
                                        {loading ? 'Saving...' : 'Complete Setup'}
                                    </button>
                                )
                            )}
                        </div>
                    </div>
                )}
                
            </div>
        </div>
    );
};

export default TestBuilder;
