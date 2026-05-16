import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
    ArrowLeft, Search, Download, User, Clock, 
    CheckCircle, XCircle, AlertTriangle, Monitor,
    ChevronsRight, FileText
} from 'lucide-react';

const TestResultsAdmin = () => {
    const { testId } = useParams();
    const navigate = useNavigate();
    
    const [testMeta, setTestMeta] = useState(null);
    const [assignments, setAssignments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    
    // Detailed Modal State
    const [selectedAssignment, setSelectedAssignment] = useState(null);
    const [detailedResult, setDetailedResult] = useState(null);
    const [modalLoading, setModalLoading] = useState(false);
    const [activeTab, setActiveTab] = useState('performance'); // performance | proctoring

    useEffect(() => {
        fetchOverviewData();
    }, [testId]);

    const fetchOverviewData = async () => {
        setLoading(true);
        try {
            const [testRes, progressRes] = await Promise.all([
                axios.get(`http://localhost:5000/api/tests/${testId}`),
                axios.get(`http://localhost:5000/api/tests/${testId}/live-progress`)
            ]);
            setTestMeta(testRes.data);
            setAssignments(progressRes.data.assignments);
        } catch (err) {
            console.error("Failed to fetch test results overview.", err);
        } finally {
            setLoading(false);
        }
    };

    const fetchDetailedResult = async (assignmentId) => {
        setModalLoading(true);
        try {
            const res = await axios.get(`http://localhost:5000/api/tests/assignments/${assignmentId}/result`);
            setDetailedResult(res.data.assignment);
        } catch (err) {
            console.error("Failed to fetch detailed result", err);
        } finally {
            setModalLoading(false);
        }
    };

    const handleRowClick = (assignment) => {
        setSelectedAssignment(assignment);
        setDetailedResult(null);
        setActiveTab('performance');
        fetchDetailedResult(assignment.id);
    };

    const handlePublishResults = async () => {
        if (!window.confirm("Are you sure you want to release these results to candidates?")) return;
        try {
            await axios.put(`http://localhost:5000/api/tests/${testId}/publish-results`);
            setTestMeta({...testMeta, resultsPublished: true});
            alert("Results published successfully!");
        } catch (err) {
            console.error(err);
            alert("Failed to publish results.");
        }
    };

    const closeDetailedModal = () => {
        setSelectedAssignment(null);
        setDetailedResult(null);
    };

    // Export Main CSV (Excel compatible)
    const exportGlobalCSV = () => {
        if (!assignments.length || !testMeta) return;
        
        let csvContent = "";
        
        // Headers
        csvContent += "Candidate ID,Candidate Name,Candidate Email,Status,Score,Percentage,Started At,Completed At\n";
        
        // Rows
        assignments.forEach(a => {
            const id = a.user?.id || '';
            const name = `"${a.user?.name || ''}"`;
            const email = `"${a.user?.email || ''}"`;
            const status = a.status;
            const score = a.score !== null ? a.score : 'N/A';
            const perc = testMeta?.totalMarks ? `${((a.score || 0) / testMeta.totalMarks * 100).toFixed(2)}%` : 'N/A';
            const start = a.startedAt ? `"${new Date(a.startedAt).toLocaleString()}"` : 'N/A';
            const end = a.completedAt ? `"${new Date(a.completedAt).toLocaleString()}"` : 'N/A';
            
            csvContent += `${id},${name},${email},${status},${score},${perc},${start},${end}\n`;
        });

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        const filename = (testMeta?.title || "Assessment").replace(/[^a-z0-9]/gi, '_') + "_Results.csv";
        
        link.setAttribute("href", url);
        link.setAttribute("download", filename);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    // Export Specific Candidate Report
    const exportCandidateReport = () => {
        if (!detailedResult || !detailedResult.user) return;
        
        let csvContent = "";
        
        // Candidate Meta
        csvContent += "Candidate Report\n\n";
        csvContent += `Name:,${detailedResult.user.name}\n`;
        csvContent += `Email:,${detailedResult.user.email}\n`;
        csvContent += `Final Score:,${detailedResult.score} / ${detailedResult.totalMarks}\n`;
        csvContent += `Percentage:,${detailedResult.percentage}%\n\n`;

        // Proctoring Events
        csvContent += "Proctoring Logs\n";
        csvContent += "Timestamp,Event Type,Details\n";
        (detailedResult.events || []).forEach(e => {
            csvContent += `"${new Date(e.timestamp).toLocaleString()}","${e.eventType}","${e.details || ''}"\n`;
        });

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        const filename = (detailedResult.user.name || "Candidate").replace(/[^a-z0-9]/gi, '_') + "_Report.csv";

        link.setAttribute("href", url);
        link.setAttribute("download", filename);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const filteredAssignments = assignments.filter(a => {
        if (!searchQuery) return true;
        const lowerQ = searchQuery.toLowerCase();
        return (
            (a.user?.name || '').toLowerCase().includes(lowerQ) ||
            (a.user?.email || '').toLowerCase().includes(lowerQ)
        );
    });

    if (loading) {
        return <div className="flex h-screen items-center justify-center text-slate-500">Loading Assessment Results...</div>;
    }

    return (
        <div className="flex flex-col h-[calc(100vh-140px)] bg-slate-50 overflow-hidden rounded-xl border border-slate-200">
            {/* Header */}
            <div className="bg-white border-b border-slate-200 px-6 py-5 shrink-0 flex flex-col sm:flex-row justify-between items-center z-10 shadow-sm">
                <div className="flex items-center gap-4">
                    <button onClick={() => navigate('/admin')} className="p-2 -ml-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-md transition-colors"><ArrowLeft size={18} /></button>
                    <div>
                        <h1 className="text-xl font-bold text-slate-900 tracking-tight">{testMeta?.title} (Results)</h1>
                        <p className="text-sm text-slate-500">{assignments.length} total assignments • {testMeta?.totalMarks || 0} Total Marks</p>
                    </div>
                </div>
                <div className="flex items-center gap-3 mt-4 sm:mt-0">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                        <input
                            type="text"
                            placeholder="Search candidate name..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="bg-slate-50 border border-slate-200 text-slate-800 text-sm rounded-md pl-9 pr-4 py-2 w-64 focus:outline-none focus:ring-1 focus:ring-slate-400"
                        />
                    </div>
                    {!testMeta?.resultsPublished && testMeta?.status === 'PUBLISHED' && (
                        <button 
                            onClick={handlePublishResults}
                            className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-md text-sm font-medium shadow-sm transition-colors"
                        >
                            <CheckCircle size={16} /> Release Results
                        </button>
                    )}
                    <button 
                        onClick={exportGlobalCSV}
                        className="flex items-center gap-2 bg-slate-950 hover:bg-slate-800 text-white px-4 py-2 rounded-md text-sm font-medium shadow-sm transition-colors"
                    >
                        <Download size={16} /> Export CSV
                    </button>
                </div>
            </div>

            {/* Datatable */}
            <div className="flex-1 overflow-auto">
                <table className="w-full text-left border-collapse text-sm">
                    <thead className="bg-white sticky top-0 border-b border-slate-200 z-10 shadow-sm">
                        <tr>
                            <th className="px-6 py-4 font-semibold text-slate-500 uppercase tracking-wider text-xs">Candidate</th>
                            <th className="px-6 py-4 font-semibold text-slate-500 uppercase tracking-wider text-xs">Status</th>
                            <th className="px-6 py-4 font-semibold text-slate-500 uppercase tracking-wider text-xs">Duration</th>
                            <th className="px-6 py-4 font-semibold text-slate-500 uppercase tracking-wider text-xs">Score</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                        {filteredAssignments.map((a) => {
                            let duration = 'N/A';
                            if (a.startedAt && a.completedAt) {
                                const ms = new Date(a.completedAt) - new Date(a.startedAt);
                                duration = Math.floor(ms / 60000) + 'm ' + Math.floor((ms % 60000) / 1000) + 's';
                            }

                            let statusText = 'Unknown';
                            let statusClasses = 'bg-slate-100 text-slate-500';

                            if (a.status === 'COMPLETED') {
                                statusText = 'Attended';
                                statusClasses = 'bg-emerald-100 text-emerald-700';
                            } else if (a.status === 'PENDING') {
                                statusText = 'Not Attempted';
                                statusClasses = 'bg-slate-100 text-slate-500';
                            } else if (a.status === 'ACTIVE') {
                                statusText = 'Incomplete';
                                statusClasses = 'bg-amber-100 text-amber-700';
                            } else if (a.status === 'TERMINATED') {
                                statusText = 'Terminated';
                                statusClasses = 'bg-rose-100 text-rose-700';
                            }

                            return (
                                <tr 
                                    key={a.id} 
                                    onClick={() => handleRowClick(a)}
                                    className="hover:bg-slate-50 cursor-pointer transition-colors group"
                                >
                                    <td className="px-6 py-4">
                                        <div className="font-medium text-slate-900 group-hover:text-indigo-600 transition-colors">{a.user?.name || 'Unknown'}</div>
                                        <div className="text-slate-500 text-xs mt-0.5">{a.user?.email || 'N/A'}</div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${statusClasses}`}>
                                            {statusText}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 text-slate-600">{duration}</td>
                                    <td className="px-6 py-4">
                                        {a.score !== null ? (
                                            <div className="font-mono text-slate-900 font-medium">
                                                {a.score} <span className="text-slate-400">/ {testMeta?.totalMarks || '?'}</span>
                                            </div>
                                        ) : (
                                            <span className="text-slate-400 italic">Unscored</span>
                                        )}
                                    </td>
                                </tr>
                            );
                        })}
                        {filteredAssignments.length === 0 && (
                            <tr>
                                <td colSpan="4" className="text-center py-10 text-slate-500">No candidates found matching your criteria.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* Detailed Drawer (Modal) */}
            {selectedAssignment && (
                <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-sm transition-opacity">
                    <div className="w-[600px] h-full bg-white shadow-2xl flex flex-col animate-in slide-in-from-right duration-300">
                        {/* Header */}
                        <div className="p-6 border-b border-slate-200 bg-white sticky top-0 flex justify-between items-start shrink-0">
                            <div>
                                <h2 className="text-xl font-bold text-slate-900">{selectedAssignment.user.name}</h2>
                                <p className="text-sm text-slate-500 mt-1">{selectedAssignment.user.email}</p>
                            </div>
                            <button onClick={closeDetailedModal} className="text-slate-400 hover:text-slate-600 bg-slate-50 hover:bg-slate-100 p-2 rounded-full transition-colors">
                                <ChevronsRight size={20} />
                            </button>
                        </div>

                        {modalLoading || !detailedResult ? (
                            <div className="flex-1 flex items-center justify-center text-slate-400">Loading Candidate Profile...</div>
                        ) : (
                            <div className="flex flex-col flex-1 overflow-hidden">
                                {/* Profile overview card */}
                                <div className="p-6 shrink-0 bg-slate-50 border-b border-slate-200">
                                    <div className="flex justify-between items-center mb-4">
                                        <div className="text-3xl font-mono font-black text-slate-900">
                                            {detailedResult.score} <span className="text-slate-400 text-xl font-medium">/ {detailedResult.totalMarks}</span>
                                        </div>
                                        <div className="text-right">
                                            <div className="text-lg font-bold text-indigo-600">{detailedResult.percentage}%</div>
                                            <div className="text-xs text-slate-500 uppercase tracking-widest font-semibold">Final Grade</div>
                                        </div>
                                    </div>

                                    {detailedResult.submissionNote === 'ABRUPTLY_CLOSED_WITHOUT_SUBMITTING' && (
                                        <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-md flex items-center gap-3">
                                            <AlertTriangle size={18} className="text-amber-600 shrink-0" />
                                            <div className="text-xs text-amber-800 leading-tight">
                                                <span className="font-bold block uppercase mb-0.5">Abrupt Termination</span>
                                                System force-closed this session because the window ended before the candidate submitted.
                                            </div>
                                        </div>
                                    )}

                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="bg-white p-3 rounded-md border border-slate-200 flex items-center gap-3 shadow-sm">
                                            <Clock size={16} className="text-slate-400" />
                                            <div>
                                                <div className="text-[10px] uppercase text-slate-400 font-bold tracking-wider">Started</div>
                                                <div className="text-sm text-slate-700 font-medium">
                                                    {detailedResult.startedAt ? new Date(detailedResult.startedAt).toLocaleTimeString() : 'N/A'}
                                                </div>
                                            </div>
                                        </div>
                                        <div className="bg-white p-3 rounded-md border border-slate-200 flex items-center gap-3 shadow-sm">
                                            <CheckCircle size={16} className="text-emerald-500" />
                                            <div>
                                                <div className="text-[10px] uppercase text-slate-400 font-bold tracking-wider">Completed</div>
                                                <div className="text-sm text-slate-700 font-medium">
                                                    {detailedResult.completedAt ? new Date(detailedResult.completedAt).toLocaleTimeString() : 'N/A'}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="mt-4 flex justify-end">
                                        <button 
                                            onClick={exportCandidateReport}
                                            className="flex items-center gap-2 bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-700 px-4 py-2 rounded-md text-xs font-medium shadow-sm transition-all"
                                        >
                                            <FileText size={14} /> Download Individual Report
                                        </button>
                                    </div>
                                </div>

                                {/* Tabs Navigation */}
                                <div className="flex px-6 border-b border-slate-200 shrink-0">
                                    <button 
                                        className={`px-4 py-3 text-sm font-semibold border-b-2 transition-colors ${activeTab === 'performance' ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
                                        onClick={() => setActiveTab('performance')}
                                    >Performance Breakdown</button>
                                    <button 
                                        className={`px-4 py-3 text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${activeTab === 'proctoring' ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
                                        onClick={() => setActiveTab('proctoring')}
                                    >
                                        Log & Activity
                                        {(detailedResult.events || []).length > 0 && (
                                            <span className="bg-red-100 text-red-600 px-1.5 py-0.5 rounded text-[10px]">{detailedResult.events.length}</span>
                                        )}
                                    </button>
                                </div>

                                {/* Tabs Content */}
                                <div className="flex-1 overflow-y-auto p-6 bg-white">
                                    
                                    {activeTab === 'performance' && (
                                        <div className="space-y-4">
                                            {detailedResult.breakdown.length === 0 ? (
                                                <p className="text-slate-500">No breakdowns available.</p>
                                            ) : (
                                                detailedResult.breakdown.map((q, i) => {
                                                    const isFull = q.obtained === q.marks;
                                                    const isPartial = q.obtained > 0 && q.obtained < q.marks;
                                                    
                                                    return (
                                                        <div key={i} className={`p-4 border rounded-xl flex flex-col gap-2 relative overflow-hidden ${isFull ? 'bg-emerald-50/50 border-emerald-100' : isPartial ? 'bg-amber-50/50 border-amber-100' : 'bg-red-50/50 border-red-100'}`}>
                                                            <div className="flex justify-between items-start">
                                                                <div className="flex items-center gap-2">
                                                                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${q.type === 'MCQ' ? 'bg-slate-200 text-slate-700' : 'bg-indigo-100 text-indigo-700'}`}>{q.type}</span>
                                                                    <span className="text-sm font-semibold text-slate-800">Question ID: {q.questionId}</span>
                                                                </div>
                                                                <div className={`font-mono font-bold text-sm ${isFull ? 'text-emerald-700' : isPartial ? 'text-amber-700' : 'text-red-600'}`}>
                                                                    {q.obtained} <span className="text-slate-400 font-medium">/ {q.marks}</span>
                                                                </div>
                                                            </div>
                                                            {q.type === 'CODING' && (
                                                                <div className="text-xs text-slate-600 mt-1">
                                                                    Test Cases Passed: <span className="font-semibold">{q.passed || 0} / {q.total || 0}</span>
                                                                </div>
                                                            )}
                                                            {/* Visual Indicator bars */}
                                                            <div className="absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b opacity-50" style={{ backgroundImage: isFull ? 'linear-gradient(to bottom, #10b981, #34d399)' : isPartial ? 'linear-gradient(to bottom, #f59e0b, #fbbf24)' : 'linear-gradient(to bottom, #ef4444, #f87171)' }}></div>
                                                        </div>
                                                    )
                                                })
                                            )}
                                        </div>
                                    )}

                                    {activeTab === 'proctoring' && (
                                        <div className="relative border-l border-slate-200 ml-4 space-y-8 pb-10">
                                            {(!detailedResult.events || detailedResult.events.length === 0) ? (
                                                <div className="ml-6 flex items-center gap-3 p-4 bg-emerald-50 text-emerald-800 rounded-lg text-sm font-medium">
                                                    <CheckCircle size={18} /> No violations or tab switches recorded!
                                                </div>
                                            ) : (
                                                detailedResult.events.map((evt, idx) => (
                                                    <div key={idx} className="relative ml-6">
                                                        <div className="absolute -left-[35px] top-0 w-5 h-5 bg-white border-2 border-slate-200 rounded-full flex items-center justify-center p-[2px]">
                                                            {evt.eventType.includes('WARNING') || evt.eventType.includes('TAB') ? <AlertTriangle size={12} className="text-amber-500" /> : <Monitor size={12} className="text-slate-500" />}
                                                        </div>
                                                        <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
                                                            <div className="flex justify-between items-center mb-1">
                                                                <span className="font-semibold text-sm text-slate-800">{evt.eventType}</span>
                                                                <span className="text-xs text-slate-400 font-mono">{new Date(evt.timestamp).toLocaleTimeString()}</span>
                                                            </div>
                                                            {evt.details && <p className="text-xs text-slate-600">{evt.details}</p>}
                                                        </div>
                                                    </div>
                                                ))
                                            )}
                                        </div>
                                    )}

                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default TestResultsAdmin;
