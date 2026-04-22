import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { 
    PlusCircle, Edit, Play, Eye, Calendar, Clock, HelpCircle, Trash2, 
    BarChart3, AlertCircle, AlertTriangle, X, Zap, XCircle, Activity
} from 'lucide-react';
import TestBuilder from './TestBuilder';

/* ─── Danger Confirmation Modal (Delete) ─────────────────────── */
const DeleteConfirmModal = ({ test, onConfirm, onCancel, loading }) => {
    const [confirmText, setConfirmText] = useState('');
    const isValid = confirmText.trim().toUpperCase() === 'DELETE';

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onCancel} />
            <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md border border-rose-200 overflow-hidden animate-in zoom-in-95 duration-200">
                <div className="h-1.5 w-full bg-gradient-to-r from-rose-500 to-red-600" />
                <div className="p-6">
                    <div className="flex items-start gap-4 mb-5">
                        <div className="w-11 h-11 rounded-xl bg-rose-100 flex items-center justify-center shrink-0">
                            <AlertTriangle size={22} className="text-rose-600" />
                        </div>
                        <div>
                            <h2 className="text-lg font-bold text-slate-900">Delete Test Permanently</h2>
                            <p className="text-sm text-slate-500 mt-0.5">This action cannot be undone.</p>
                        </div>
                        <button onClick={onCancel} className="ml-auto p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors">
                            <X size={18} />
                        </button>
                    </div>

                    <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 mb-5">
                        <p className="text-sm font-semibold text-rose-800 mb-2">"{test?.title}" — everything will be erased:</p>
                        <ul className="space-y-1.5 text-sm text-rose-700">
                            <li className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-rose-400 shrink-0" />All questions and test cases</li>
                            <li className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-rose-400 shrink-0" />All user assignments and progress</li>
                            <li className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-rose-400 shrink-0" />All scores and submissions</li>
                        </ul>
                    </div>

                    <div className="mb-5">
                        <label className="block text-sm font-semibold text-slate-700 mb-2">Type <span className="font-black text-rose-600 font-mono">DELETE</span> to confirm</label>
                        <input
                            autoFocus
                            className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm font-mono tracking-widest focus:outline-none focus:border-rose-400 focus:ring-4 focus:ring-rose-100 transition-all"
                            placeholder="DELETE" value={confirmText} onChange={(e) => setConfirmText(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && isValid && !loading && onConfirm()}
                        />
                    </div>
                    <div className="flex gap-3">
                        <button onClick={onCancel} className="flex-1 px-4 py-2.5 rounded-xl font-semibold text-sm text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors">Cancel</button>
                        <button onClick={onConfirm} disabled={!isValid || loading} className="flex-1 px-4 py-2.5 rounded-xl font-bold text-sm text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all inline-flex items-center justify-center gap-2">
                            {loading ? <><div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />Deleting...</> : <><Trash2 size={15} /> Delete Forever</>}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

/* ─── Cancel Confirmation Modal (For Live Tests) ───────────────── */
const CancelConfirmModal = ({ test, onConfirm, onCancel, loading }) => {
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onCancel} />
            <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md border border-amber-200 overflow-hidden animate-in zoom-in-95 duration-200">
                <div className="h-1.5 w-full bg-gradient-to-r from-amber-400 to-orange-500" />
                <div className="p-6">
                    <div className="flex items-start gap-4 mb-5">
                        <div className="w-11 h-11 rounded-xl bg-amber-100 flex items-center justify-center shrink-0">
                            <XCircle size={22} className="text-amber-600" />
                        </div>
                        <div>
                            <h2 className="text-lg font-bold text-slate-900">Cancel Live Test</h2>
                            <p className="text-sm text-slate-500 mt-0.5">Stop candidates from taking this test.</p>
                        </div>
                        <button onClick={onCancel} className="ml-auto p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors">
                            <X size={18} />
                        </button>
                    </div>

                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-5">
                        <p className="text-sm font-semibold text-amber-800 mb-2">Are you sure you want to cancel "{test?.title}"?</p>
                        <p className="text-sm text-amber-700 leading-relaxed">
                            This will immediately lock out any candidates currently taking the test. The test data will NOT be deleted, but it will no longer be accessible to users.
                        </p>
                    </div>

                    <div className="flex gap-3">
                        <button onClick={onCancel} className="flex-1 px-4 py-2.5 rounded-xl font-semibold text-sm text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors">Back</button>
                        <button onClick={onConfirm} disabled={loading} className="flex-1 px-4 py-2.5 rounded-xl font-bold text-sm text-white bg-amber-600 hover:bg-amber-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all inline-flex items-center justify-center gap-2">
                            {loading ? <><div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />Cancelling...</> : <><XCircle size={15} /> Confirm Cancel</>}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

/* ─── Main Component ──────────────────────────────────────────── */
const TestManagement = () => {
    const [tests, setTests] = useState([]);
    const [liveProgress, setLiveProgress] = useState({});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    
    const [viewMode, setViewMode] = useState('LIST');
    const [selectedTestId, setSelectedTestId] = useState(null);
    const [filter, setFilter] = useState('ALL'); // 'ALL', 'PUBLISHED', 'DRAFT', 'CANCELLED'

    const [deleteTarget, setDeleteTarget] = useState(null);
    const [cancelTarget, setCancelTarget] = useState(null);
    const [actionLoading, setActionLoading] = useState(false);

    useEffect(() => {
        if (viewMode === 'LIST') fetchTests();
    }, [viewMode]);

    const fetchTests = async () => {
        setLoading(true);
        setError('');
        try {
            const res = await axios.get('http://localhost:5000/api/tests');
            const allTests = res.data.tests || [];
            
            const sortedTests = allTests.sort((a, b) => {
                if (a.status === b.status) return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
                return a.status === 'PUBLISHED' ? -1 : 1;
            });
            
            setTests(sortedTests);

            const publishedTests = sortedTests.filter((test) => test.status === 'PUBLISHED');
            if (publishedTests.length > 0) {
                const progressEntries = await Promise.all(
                    publishedTests.map(async (test) => {
                        try {
                            const progressRes = await axios.get(`http://localhost:5000/api/tests/${test.id}/live-progress`);
                            return [test.id, progressRes.data];
                        } catch {
                            return [test.id, null];
                        }
                    })
                );
                setLiveProgress(Object.fromEntries(progressEntries));
            } else {
                setLiveProgress({});
            }
        } catch (err) {
            setError('Failed to load tests. Ensure backend is running.');
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleCreateNew = () => { setSelectedTestId(null); setViewMode('CREATE'); };
    const handleEdit = (id) => { setSelectedTestId(id); setViewMode('EDIT'); };

    const handleGoLive = async (id, isScheduled = false, forceNow = false) => {
        const message = forceNow
            ? "This test has a schedule. Go Live Now will OVERRIDE schedule and make it available immediately. Continue?"
            : "Are you sure you want to go live with this test? You will not be able to modify the core structure anymore.";
        if (!window.confirm(message)) return;
        try {
            await axios.put(`http://localhost:5000/api/tests/${id}/publish`, { overrideSchedule: !!(isScheduled && forceNow) });
            fetchTests();
        } catch (err) {
            alert('Error publishing test. Ensure all aspects are filled.');
        }
    };

    const handleDeleteClick = (test) => setDeleteTarget(test);
    const handleCancelClick = (test) => setCancelTarget(test);

    const handleDeleteConfirm = async () => {
        if (!deleteTarget) return;
        setActionLoading(true);
        try {
            await axios.delete(`http://localhost:5000/api/tests/${deleteTarget.id}`);
            setDeleteTarget(null);
            fetchTests();
        } catch (err) {
            alert('Failed to delete test. Please try again.');
        } finally {
            setActionLoading(false);
        }
    };

    const handleCancelConfirm = async () => {
        if (!cancelTarget) return;
        setActionLoading(true);
        try {
            await axios.put(`http://localhost:5000/api/tests/${cancelTarget.id}/cancel`);
            setCancelTarget(null);
            fetchTests();
        } catch (err) {
            alert('Failed to cancel test. Please try again.');
        } finally {
            setActionLoading(false);
        }
    };

    if (viewMode === 'CREATE' || viewMode === 'EDIT') {
        return <TestBuilder existingTestId={selectedTestId} onBack={() => setViewMode('LIST')} />;
    }

    const filteredTests = tests.filter(t => filter === 'ALL' ? true : t.status === filter);

    return (
        <>
            {deleteTarget && (
                <DeleteConfirmModal test={deleteTarget} onConfirm={handleDeleteConfirm} onCancel={() => setDeleteTarget(null)} loading={actionLoading} />
            )}
            {cancelTarget && (
                <CancelConfirmModal test={cancelTarget} onConfirm={handleCancelConfirm} onCancel={() => setCancelTarget(null)} loading={actionLoading} />
            )}

            <div className="w-full">
                <div className="flex justify-between items-center mb-6">
                    <div className="flex items-center gap-2 bg-slate-100/50 p-1 rounded-md border border-slate-200">
                        {['ALL', 'PUBLISHED', 'DRAFT', 'CANCELLED'].map((f) => (
                            <button
                                key={f}
                                onClick={() => setFilter(f)}
                                className={`px-4 py-1.5 rounded text-sm font-medium transition-colors ${
                                    filter === f ? 'bg-white text-slate-900 shadow-sm border border-slate-200/50' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-200/50 border border-transparent'
                                }`}
                            >
                                {f.charAt(0) + f.slice(1).toLowerCase()}
                            </button>
                        ))}
                    </div>
                    
                    <button 
                        onClick={handleCreateNew} 
                        className="inline-flex items-center justify-center px-4 py-2 rounded-sm font-semibold transition-colors text-sm gap-2 bg-slate-950 text-white hover:bg-slate-800"
                    >
                        <PlusCircle size={16} /> New Assessment
                    </button>
                </div>

                {error && <div className="p-4 rounded-xl mb-6 text-sm bg-red-50 text-red-600 border border-red-200/60 flex items-center gap-3"><AlertCircle size={20} />{error}</div>}

                {loading ? (
                    <div className="grid grid-cols-[repeat(auto-fill,minmax(340px,1fr))] gap-6">
                        {[1,2,3].map(i => (
                            <div key={i} className="bg-white border border-slate-200 rounded-md p-6 h-64 animate-pulse flex flex-col">
                                <div className="h-6 bg-slate-100 rounded w-2/3 mb-4"></div>
                                <div className="h-4 bg-slate-50 rounded w-full mb-2"></div>
                                <div className="h-4 bg-slate-50 rounded w-4/5 mb-8"></div>
                                <div className="mt-auto flex justify-end gap-2"><div className="h-8 w-24 bg-slate-100 rounded"></div></div>
                            </div>
                        ))}
                    </div>
                ) : filteredTests.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-md text-center p-16 flex flex-col items-center justify-center min-h-[400px]">
                        <div className="w-16 h-16 bg-slate-100 border border-slate-200 rounded-sm flex items-center justify-center mb-6"><PlusCircle size={32} className="text-slate-400" /></div>
                        <h3 className="text-xl font-medium mb-2 text-slate-900 tracking-tight">No Assessments {filter !== 'ALL' && `in ${filter}`}</h3>
                        <p className="text-slate-500 mb-8 max-w-sm text-sm">Create structured coding or MCQ tests to evaluate candidates seamlessly.</p>
                        <button onClick={handleCreateNew} className="inline-flex items-center justify-center px-6 py-2.5 rounded-sm font-semibold transition-colors text-sm bg-slate-950 text-white hover:bg-slate-800">
                            Create Assessment
                        </button>
                    </div>
                ) : (
                    <div className="grid grid-cols-[repeat(auto-fill,minmax(340px,1fr))] gap-6">
                        {filteredTests.map(test => {
                            const hasFutureSchedule = !!test.startDate && new Date(test.startDate) > new Date();
                            const canForceLiveNow = hasFutureSchedule;
                            const progress = liveProgress[test.id];
                            const startedCount = progress?.summary?.startedCount || 0;
                            const totalAssigned = progress?.summary?.totalAssigned || 0;
                            const completionRate = totalAssigned > 0 ? Math.round((progress?.summary?.completedCount || 0) / totalAssigned * 100) : 0;
                            
                            const isExpired = test.isExpired || false;
                            const isPublished = test.status === 'PUBLISHED';
                            const isLive = isPublished && !isExpired;
                            const isCancelled = test.status === 'CANCELLED';
                            const isDraft = test.status === 'DRAFT';
                            
                            return (
                                <div key={test.id} className="bg-white border border-slate-200 hover:border-slate-300 hover:shadow-[0_2px_10px_-3px_rgba(0,0,0,0.05)] rounded-md p-5 transition-all flex flex-col h-full group">
                                    <div className="flex justify-between items-start mb-2">
                                        <h3 className="font-semibold text-base text-slate-900 tracking-tight line-clamp-1 pr-4">{test.title}</h3>
                                        <div className="flex items-center gap-1.5 px-2 py-1 bg-slate-50 rounded-md border border-slate-200/60 shrink-0">
                                            <div className="flex items-center gap-1.5">
                                                <div className={`w-1.5 h-1.5 rounded-full ${
                                                    isLive ? (hasFutureSchedule ? 'bg-amber-400' : 'bg-emerald-500') : isExpired ? 'bg-slate-400' : isCancelled ? 'bg-rose-500' : 'bg-slate-300'
                                                }`}></div>
                                                <span className="text-[10px] font-semibold text-slate-600 uppercase tracking-widest leading-none">
                                                    {isLive ? (hasFutureSchedule ? 'Scheduled' : 'Live') : isExpired ? 'Over' : isCancelled ? 'Cancelled' : 'Draft'}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                    
                                    <p className="text-sm text-slate-500 mb-5 line-clamp-2 min-h-[40px] leading-relaxed">
                                        {test.description || "No description provided."}
                                    </p>

                                    <div className="grid grid-cols-2 text-[13px] text-slate-500 gap-y-2.5 mb-5">
                                        <div className="flex items-center gap-2">
                                            <Clock size={14} className="text-slate-400"/>
                                            <span>{test.duration} min</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <HelpCircle size={14} className="text-slate-400"/>
                                            <span>{test._count.questions} questions</span>
                                        </div>
                                        {test.startDate ? (
                                            <div className="flex items-center gap-2 col-span-2">
                                                <Calendar size={14} className="text-slate-400"/>
                                                <span className="text-slate-600 font-medium">
                                                    {new Date(test.startDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                                </span>
                                            </div>
                                        ) : (
                                            <div className="flex items-center gap-2 col-span-2">
                                                <Calendar size={14} className="text-slate-300"/>
                                                <span className="text-slate-400 italic">No restriction</span>
                                            </div>
                                        )}
                                    </div>

                                    {isPublished && progress && (
                                        <div className="mb-5 pt-4 border-t border-slate-100">
                                            <div className="flex items-center justify-between text-[10px] uppercase tracking-wider font-semibold text-slate-500 mb-2">
                                                <span>Engagement</span>
                                                <span className="text-slate-900 font-mono">{startedCount} / {totalAssigned}</span>
                                            </div>
                                            <div className="w-full bg-slate-100 rounded-none h-1 mb-1.5">
                                                <div className="bg-slate-900 h-1 rounded-none transition-all duration-500" style={{ width: `${completionRate}%` }}></div>
                                            </div>
                                        </div>
                                    )}
                                    
                                    <div className="mt-auto pt-3 border-t border-slate-100 flex items-center justify-between -mx-1">
                                        <div className="flex gap-0.5">
                                            {/* View Config / Edit Draft */}
                                            <button 
                                                onClick={() => handleEdit(test.id)} 
                                                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                                            >
                                                {!isDraft ? <><Eye size={14} /> Details</> : <><Edit size={14} /> Edit</>}
                                            </button>

                                            {/* Live Monitor / Results (only for published) */}
                                            {(isLive || isExpired) && (
                                                <button 
                                                    onClick={() => window.open(isExpired ? `/admin/test/${test.id}/results` : `/admin/live/${test.id}`, '_blank')} 
                                                    className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors ${isLive ? 'text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'}`}
                                                >
                                                    <Activity size={14} /> {isExpired ? 'Results' : 'Monitor'}
                                                </button>
                                            )}
                                            
                                            {/* Go Live (only for drafts) */}
                                            {isDraft && (
                                                <button 
                                                    onClick={() => handleGoLive(test.id, hasFutureSchedule, false)} 
                                                    className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded-md transition-colors"
                                                >
                                                    <Play size={14} className="fill-current" /> Publish
                                                </button>
                                            )}

                                            {/* Launch Now (for scheduled published that haven't started) */}
                                            {isLive && canForceLiveNow && (
                                                <button 
                                                    onClick={() => handleGoLive(test.id, true, true)} 
                                                    className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-amber-700 hover:text-amber-800 hover:bg-amber-50 rounded-md transition-colors"
                                                >
                                                    <Play size={14} className="fill-current" /> Launch Now
                                                </button>
                                            )}
                                        </div>

                                        <div className="flex gap-0.5">
                                            {/* Cancel Test (only for published) */}
                                            {isLive && (
                                                <button 
                                                    onClick={() => handleCancelClick(test)} 
                                                    className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-md transition-colors"
                                                    title="Cancel Live Test"
                                                >
                                                    <XCircle size={14} />
                                                </button>
                                            )}

                                            {/* Delete Test (only for Draft and Cancelled) */}
                                            {(!isPublished) && (
                                                <button 
                                                    onClick={() => handleDeleteClick(test)} 
                                                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors"
                                                    title="Delete Test"
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </>
    );
};

export default TestManagement;
