import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Clock, BookOpen, CalendarDays, AlertTriangle, Code, List, CheckCircle2, XCircle } from 'lucide-react';

/* ─── helpers ─────────────────────────────────────────────────── */
const formatIST = (dateLike) => {
    if (!dateLike) return '—';
    return new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit', hour12: true,
    }).format(new Date(dateLike));
};

/* ─── Main Page ───────────────────────────────────────────────── */
const TestResult = () => {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const assignmentId = searchParams.get('assignmentId');

    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        const load = async () => {
            if (!assignmentId) { setError('No assignment ID provided.'); setLoading(false); return; }
            try {
                const res = await fetch(`http://localhost:5000/api/tests/assignments/${assignmentId}/result`);
                if (!res.ok) throw new Error('Not found');
                const json = await res.json();
                setData(json.assignment);
            } catch {
                setError('Could not load result. Please try again.');
            } finally {
                setLoading(false);
            }
        };
        load();
    }, [assignmentId]);

    if (loading) return (
        <div className="min-h-screen bg-white flex items-center justify-center">
            <div className="flex flex-col items-center gap-3 text-slate-400">
                <div className="w-8 h-8 border-2 border-slate-200 border-t-slate-500 rounded-full animate-spin" />
                <p className="text-sm">Loading result...</p>
            </div>
        </div>
    );

    if (error || !data) return (
        <div className="min-h-screen bg-white flex items-center justify-center">
            <div className="text-center max-w-sm">
                <AlertTriangle size={32} className="text-slate-400 mx-auto mb-3" />
                <p className="font-semibold text-slate-700 mb-1">Result Not Available</p>
                <p className="text-sm text-slate-400 mb-6">{error || 'Something went wrong.'}</p>
                <button onClick={() => navigate('/dashboard')} className="px-5 py-2.5 bg-slate-900 text-white rounded-lg text-sm font-semibold hover:bg-slate-700 transition-colors">
                    Back to Dashboard
                </button>
            </div>
        </div>
    );

    const { test, score, percentage, totalMarks, status } = data;
    const questions = test.questions || [];
    const mcqQs = questions.filter(q => q.type === 'MCQ');
    const codingQs = questions.filter(q => q.type === 'CODING');
    const isSubmitted = status === 'COMPLETED';
    const pct = percentage ?? null;

    return (
        <div className="min-h-screen bg-[#f8f8f8] font-sans">

            {/* Top Nav */}
            <div className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
                <button
                    onClick={() => navigate('/dashboard')}
                    className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-slate-900 transition-colors"
                >
                    <ArrowLeft size={15} /> Back to Dashboard
                </button>
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-widest">Result Report</span>
            </div>

            <div className="max-w-3xl mx-auto px-6 py-10 space-y-6">

                {/* Not submitted warning */}
                {!isSubmitted && (
                    <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-start gap-3">
                        <AlertTriangle size={16} className="text-slate-500 shrink-0 mt-0.5" />
                        <p className="text-sm text-slate-600">
                            This test was <strong>not submitted</strong> before the window closed. Score has not been evaluated.
                        </p>
                    </div>
                )}

                {/* Test Header */}
                <div className="bg-white border border-slate-200 rounded-xl p-6">
                    <div className="flex items-start justify-between gap-4 mb-4">
                        <div>
                            <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-1">{test.testType} Assessment</p>
                            <h1 className="text-xl font-bold text-slate-900">{test.title}</h1>
                            {test.description && (
                                <p className="text-sm text-slate-500 mt-1 leading-relaxed">{test.description}</p>
                            )}
                        </div>
                        <span className={`shrink-0 text-xs font-semibold px-3 py-1.5 rounded-full border ${
                            isSubmitted
                                ? 'bg-slate-900 text-white border-slate-900'
                                : 'bg-slate-100 text-slate-500 border-slate-200'
                        }`}>
                            {isSubmitted ? 'Submitted' : 'Expired'}
                        </span>
                    </div>

                    <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-500 pt-4 border-t border-slate-100">
                        <span className="flex items-center gap-1.5">
                            <Clock size={12} /> {test.duration ?? '—'} min duration
                        </span>
                        <span className="flex items-center gap-1.5">
                            <BookOpen size={12} /> {test.totalQuestions ?? questions.length} questions
                        </span>
                        {test.startDate && (
                            <span className="flex items-center gap-1.5">
                                <CalendarDays size={12} /> Start: {formatIST(test.startDate)}
                            </span>
                        )}
                        {test.endDate && (
                            <span className="flex items-center gap-1.5">
                                <CalendarDays size={12} /> End: {formatIST(test.endDate)}
                            </span>
                        )}
                    </div>
                </div>

                {/* Score Summary */}
                <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
                    {/* Main score row */}
                    <div className="px-6 py-5 flex items-center justify-between">
                        <div>
                            <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-1">Total Score</p>
                            <p className="text-3xl font-black text-slate-900">
                                {score !== null ? score : '—'}
                                <span className="text-lg font-semibold text-slate-400"> / {totalMarks}</span>
                            </p>
                        </div>
                        {pct !== null && (
                            <div className="text-right">
                                <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-1">Percentage</p>
                                <p className="text-3xl font-black text-slate-900">{pct}%</p>
                            </div>
                        )}
                    </div>

                    {/* Score bar */}
                    {pct !== null && (
                        <div className="px-6 py-4">
                            <div className="flex justify-between text-xs text-slate-400 mb-2">
                                <span>0</span>
                                <span>{totalMarks}</span>
                            </div>
                            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                                <div
                                    className="h-full bg-slate-900 rounded-full transition-all duration-700"
                                    style={{ width: `${pct}%` }}
                                />
                            </div>
                        </div>
                    )}

                    {/* Section breakdown */}
                    {(mcqQs.length > 0 && codingQs.length > 0) && (
                        <div className="px-6 py-4 grid grid-cols-2 gap-px bg-slate-100">
                            <div className="bg-white px-4 py-3">
                                <p className="text-xs text-slate-400 mb-1">MCQ Section</p>
                                <p className="text-sm font-bold text-slate-700">
                                    {mcqQs.length} questions ·{' '}
                                    {mcqQs.reduce((s, q) => s + Number(q.marks || 0), 0)} marks
                                </p>
                            </div>
                            <div className="bg-white px-4 py-3">
                                <p className="text-xs text-slate-400 mb-1">Coding Section</p>
                                <p className="text-sm font-bold text-slate-700">
                                    {codingQs.length} questions ·{' '}
                                    {codingQs.reduce((s, q) => s + Number(q.marks || 0), 0)} marks
                                </p>
                            </div>
                        </div>
                    )}
                </div>

                {/* Question Analysis */}
                {questions.length > 0 && (
                    <div className="bg-white border border-slate-200 rounded-xl">
                        <div className="px-6 py-4 border-b border-slate-100">
                            <h2 className="text-sm font-bold text-slate-800">Question Analysis</h2>
                            <p className="text-xs text-slate-400 mt-0.5">{questions.length} questions · {totalMarks} total marks</p>
                        </div>

                        <div className="divide-y divide-slate-100">
                            {questions.map((q, i) => {
                                const isMCQ = q.type === 'MCQ';
                                const breakdownEntry = data.breakdown?.find(b => b.questionId === q.id);
                                
                                let isCorrect = null;
                                let scoreText = null;
                                if (breakdownEntry) {
                                    if (isMCQ) {
                                        isCorrect = breakdownEntry.obtained > 0;
                                        scoreText = isCorrect ? 'Correct' : 'Incorrect';
                                    } else {
                                        isCorrect = breakdownEntry.obtained === q.marks && breakdownEntry.total > 0;
                                        scoreText = `${breakdownEntry.passed || 0}/${breakdownEntry.total || 0} cases`;
                                    }
                                }

                                return (
                                    <div key={q.id} className="px-6 py-4 flex items-start gap-4">
                                        {/* Status Icon or Index */}
                                        <div className="shrink-0 mt-0.5">
                                            {isCorrect === true ? (
                                                <CheckCircle2 size={24} className="text-emerald-500" />
                                            ) : isCorrect === false ? (
                                                <XCircle size={24} className="text-rose-500" />
                                            ) : (
                                                <span className="w-6 h-6 rounded-md bg-slate-100 flex items-center justify-center text-xs font-bold text-slate-500">
                                                    {i + 1}
                                                </span>
                                            )}
                                        </div>

                                        {/* Content */}
                                        <div className="flex-1 min-w-0 flex flex-col justify-center min-h-[24px]">
                                            <p className="text-sm text-slate-700 leading-snug line-clamp-2">
                                                {isMCQ
                                                    ? (q.questionText || 'Multiple Choice Question')
                                                    : (q.problemStatement || 'Coding Problem')}
                                            </p>
                                        </div>

                                        {/* Meta */}
                                        <div className="flex flex-col items-end gap-1 shrink-0">
                                            <div className="flex items-center gap-2">
                                                <span className="flex items-center gap-1 text-xs text-slate-400">
                                                    {isMCQ ? <List size={11} /> : <Code size={11} />}
                                                    {isMCQ ? 'MCQ' : 'Code'}
                                                </span>
                                                <span className="text-xs font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                                                    {q.marks} pts
                                                </span>
                                            </div>
                                            {scoreText && (
                                                <span className={`text-xs font-medium ${isCorrect ? 'text-emerald-600' : 'text-rose-600'}`}>
                                                    {scoreText}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                <p className="text-center text-xs text-slate-300 pb-6">
                    Assignment #{assignmentId} · Antigravity Assessment Platform
                </p>
            </div>
        </div>
    );
};

export default TestResult;
