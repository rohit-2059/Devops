import React, { useEffect, useState } from 'react';
import { useParams, Navigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import { Activity, Users, ShieldAlert, CheckCircle, Clock } from 'lucide-react';
import axios from 'axios';

const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
};

const LiveMonitoring = () => {
    const { testId } = useParams();
    const [socket, setSocket] = useState(null);
    const [testContext, setTestContext] = useState(null);
    const [candidates, setCandidates] = useState({});
    const [stats, setStats] = useState({ assigned: 0, active: 0, completed: 0, terminated: 0 });
    const [selectedCandidate, setSelectedCandidate] = useState(null);
    const [socketConnected, setSocketConnected] = useState(false);

    // Initial Fetch
    useEffect(() => {
        const fetchContext = async () => {
            try {
                // We're bypassing robust checks here for MVP layout.
                const testRes = await axios.get(`http://localhost:5000/api/tests/${testId}`);
                setTestContext(testRes.data);
                
                // Mount pre-existing candidates
                if (testRes.data.assignments) {
                    const initialCandidates = {};
                    testRes.data.assignments.forEach(assign => {
                        let warningsCount = 0;
                        if (assign.events) {
                            assign.events.forEach(ev => {
                                if (ev.eventType === 'TAB_SWITCH' || ev.eventType === 'FULLSCREEN_EXIT' || ev.eventType === 'PASTE_ATTEMPT') warningsCount++;
                            });
                        }

                        initialCandidates[assign.userId] = {
                            status: assign.status,
                            startedAt: assign.startedAt,
                            completedAt: assign.completedAt,
                            reason: assign.status === 'TERMINATED' ? 'Live Violation' : null,
                            events: assign.events || [],
                            warnings: warningsCount
                        };
                    });
                    setCandidates(initialCandidates);
                }
            } catch (err) {
                console.error(err);
            }
        };
        fetchContext();
    }, [testId]);

    // Socket Initialization
    useEffect(() => {
        const token = localStorage.getItem('token');
        if (!token) return;

        const newSocket = io('http://localhost:5000', {
            transports: ['websocket', 'polling']
        });

        newSocket.on('connect', () => {
            setSocketConnected(true);
            newSocket.emit('admin_join_test', { testId: Number(testId) });
        });

        newSocket.on('disconnect', () => setSocketConnected(false));

        newSocket.on('candidate_status_update', (data) => {
            setCandidates(prev => {
                const current = prev[data.userId] || { events: [], warnings: 0 };
                // Calculate durations based on new status
                let startTs = current.startedAt || (data.status === 'ACTIVE' ? new Date(data.timestamp) : null);
                
                return {
                    ...prev,
                    [data.userId]: {
                        ...current,
                        status: data.status,
                        startedAt: startTs,
                        completedAt: (data.status === 'COMPLETED' || data.status === 'TERMINATED') ? new Date(data.timestamp) : current.completedAt,
                        reason: data.reason || current.reason
                    }
                };
            });
        });

        newSocket.on('live_event', (data) => {
            setCandidates(prev => {
                const current = prev[data.userId] || { events: [], warnings: 0 };
                const newEvents = [...current.events, data];
                
                // Track Warnings
                let warningsCount = current.warnings || 0;
                if (data.eventType === 'TAB_SWITCH' || data.eventType === 'FULLSCREEN_EXIT' || data.eventType === 'PASTE_ATTEMPT') {
                    warningsCount++;
                }

                return {
                    ...prev,
                    [data.userId]: {
                        ...current,
                        events: newEvents,
                        warnings: warningsCount
                    }
                };
            });
        });

        setSocket(newSocket);

        return () => {
            newSocket.disconnect();
        };
    }, [testId]);

    // Derived Stats Tracking
    useEffect(() => {
        const cArray = Object.values(candidates);
        setStats({
            assigned: cArray.length, // Only counts those who sent an event at least
            active: cArray.filter(c => c.status === 'ACTIVE').length,
            completed: cArray.filter(c => c.status === 'COMPLETED').length,
            terminated: cArray.filter(c => c.status === 'TERMINATED').length
        });
    }, [candidates]);

    // Live Tick for Active Candidates
    const [tick, setTick] = useState(0);
    useEffect(() => {
        const interval = setInterval(() => setTick(t => t + 1), 1000);
        return () => clearInterval(interval);
    }, []);

    // Helper for table
    const renderCandidateRow = (id, c) => {
        const isSelected = selectedCandidate === id;
        
        let liveDurationText = '-';
        if (c.status === 'ACTIVE' && c.startedAt) {
            const secs = Math.floor((new Date() - new Date(c.startedAt)) / 1000);
            liveDurationText = formatTime(secs);
        } else if ((c.status === 'COMPLETED' || c.status === 'TERMINATED') && c.startedAt && c.completedAt) {
            const secs = Math.floor((new Date(c.completedAt) - new Date(c.startedAt)) / 1000);
            liveDurationText = formatTime(secs);
        }

        return (
            <tr 
                key={id} 
                onClick={() => setSelectedCandidate(id)}
                className={`cursor-pointer hover:bg-slate-50 transition-colors ${isSelected ? 'bg-indigo-50/50' : ''}`}
            >
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-slate-800">USR-{id}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">
                    {c.status === 'ACTIVE' && <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-emerald-100 text-emerald-700 animate-pulse"><Activity size={12}/> Started</span>}
                    {c.status === 'PENDING' && <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-100 text-slate-500"><Clock size={12}/> Not Started</span>}
                    {c.status === 'COMPLETED' && <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-blue-100 text-blue-700"><CheckCircle size={12}/> Completed</span>}
                    {c.status === 'TERMINATED' && <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-rose-100 text-rose-700"><ShieldAlert size={12}/> Terminated</span>}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500 font-mono">
                    {c.startedAt ? new Date(c.startedAt).toLocaleTimeString() : '-'}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500 font-mono font-medium">
                    {liveDurationText}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-800">
                    <span className={`font-semibold ${c.warnings > 0 ? 'text-amber-600' : 'text-slate-500'}`}>{c.warnings || 0}</span>
                </td>
            </tr>
        );
    };

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
            {/* Header */}
            <header className="bg-slate-900 text-white px-6 py-4 shrink-0 flex items-center justify-between border-b border-slate-800 sticky top-0 z-20">
                <div className="flex items-center gap-4">
                    <div className="relative">
                        <Activity size={24} className="text-emerald-400" />
                        <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
                    </div>
                    <div>
                        <h1 className="font-bold tracking-tight leading-none text-lg">Central Proctoring Module</h1>
                        <p className="text-slate-400 text-xs mt-1">Live Telemetry &bull; Test #{testId} {testContext ? `- ${testContext.title}` : ''}</p>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <div className="text-xs font-mono font-medium bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-700 flex items-center gap-2">
                        <div className={`w-2 h-2 rounded-full shadow-sm ${socketConnected ? 'bg-emerald-500 shadow-emerald-500/50' : 'bg-rose-500 shadow-rose-500/50'}`}></div>
                        {socketConnected ? 'Stream Active' : 'Connecting...'}
                    </div>
                </div>
            </header>

            {/* Main Area */}
            <main className="flex-1 overflow-hidden flex">
                
                {/* Left Panel: Global Tracking */}
                <div className="flex-1 overflow-y-auto p-6 scrollbar-hide border-r border-slate-200">
                    
                    {/* Summary Cards */}
                    <div className="grid grid-cols-4 gap-4 mb-8">
                        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
                            <div className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-2 flex items-center gap-2"><Users size={14}/> Assigned Sessions</div>
                            <div className="text-3xl font-black text-slate-800">{stats.assigned}</div>
                        </div>
                        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm relative overflow-hidden">
                            <div className="absolute top-0 right-0 p-4 opacity-5"><Activity size={48}/></div>
                            <div className="text-xs font-semibold text-emerald-600 uppercase tracking-widest mb-2 flex items-center gap-2"><Activity size={14}/> Active Now</div>
                            <div className="text-3xl font-black text-emerald-500">{stats.active}</div>
                        </div>
                        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
                            <div className="text-xs font-semibold text-blue-600 uppercase tracking-widest mb-2 flex items-center gap-2"><CheckCircle size={14}/> Completed</div>
                            <div className="text-3xl font-black text-blue-500">{stats.completed}</div>
                        </div>
                        <div className="bg-rose-50 rounded-xl border border-rose-200 p-4 shadow-sm relative overflow-hidden">
                            <div className="absolute right-0 bottom-0 top-0 w-2 bg-rose-500"></div>
                            <div className="text-xs font-semibold text-rose-700 uppercase tracking-widest mb-2 flex items-center gap-2"><ShieldAlert size={14}/> Terminated</div>
                            <div className="text-3xl font-black text-rose-600">{stats.terminated}</div>
                        </div>
                    </div>

                    {/* Table */}
                    <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
                        <table className="min-w-full divide-y divide-slate-200">
                            <thead className="bg-slate-50">
                                <tr>
                                    <th scope="col" className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Candidate</th>
                                    <th scope="col" className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Status</th>
                                    <th scope="col" className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Start Time</th>
                                    <th scope="col" className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Duration</th>
                                    <th scope="col" className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Violations</th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-slate-100">
                                {Object.keys(candidates).length === 0 ? (
                                    <tr>
                                        <td colSpan="5" className="px-6 py-12 text-center text-sm text-slate-500">Listening for incoming connections from candidates...</td>
                                    </tr>
                                ) : (
                                    Object.entries(candidates).map(([id, c]) => renderCandidateRow(id, c))
                                )}
                            </tbody>
                        </table>
                    </div>

                </div>

                {/* Right Panel: Deep Timeline Focus */}
                <div className="w-[450px] shrink-0 bg-white shadow-xl z-10 flex flex-col">
                    {selectedCandidate && candidates[selectedCandidate] ? (
                        <>
                            <div className="p-6 border-b border-slate-200 bg-slate-50">
                                <h2 className="text-xl font-bold text-slate-800 mb-1">Deep View: USR-{selectedCandidate}</h2>
                                <p className="text-sm text-slate-500">Detailed security log and timeline</p>
                                
                                <div className="mt-4 grid grid-cols-2 gap-3">
                                    <div className="bg-white border border-slate-200 rounded-lg p-3">
                                        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Status</div>
                                        <div className="text-sm font-semibold">{candidates[selectedCandidate].status}</div>
                                    </div>
                                    <div className="bg-white border border-rose-200 rounded-lg p-3">
                                        <div className="text-[10px] font-bold text-rose-400 uppercase tracking-widest mb-1">Total Flags</div>
                                        <div className="text-sm font-bold text-rose-600">{candidates[selectedCandidate].warnings || 0}</div>
                                    </div>
                                </div>
                            </div>
                            <div className="flex-1 overflow-y-auto p-6 space-y-6">
                                <div className="relative border-l-2 border-slate-200 ml-4 pb-4">
                                    {candidates[selectedCandidate].events.length === 0 ? (
                                        <div className="text-sm text-slate-500 pl-6 italic">No security events recorded yet.</div>
                                    ) : (
                                        candidates[selectedCandidate].events.map((ev, idx) => (
                                            <div key={idx} className="mb-6 relative">
                                                <div className="absolute w-3 h-3 bg-rose-500 rounded-full -left-[7.5px] top-1.5 shadow-[0_0_0_4px_rgba(244,63,94,0.15)]"></div>
                                                <div className="pl-6 ">
                                                    <div className="text-xs font-mono text-slate-400 mb-1">{new Date(ev.timestamp).toLocaleTimeString()}</div>
                                                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-sm font-medium text-slate-700">
                                                        {ev.eventType === 'TAB_SWITCH' && '👁️ Tab Switch / Focus Loss'}
                                                        {ev.eventType === 'FULLSCREEN_EXIT' && '🖥️ Fullscreen Mode Exited'}
                                                        {ev.eventType === 'PASTE_ATTEMPT' && '📋 External Paste Detected'}
                                                        {ev.eventType === 'TERMINATED' && '🛑 Exam Force-Terminated'}
                                                        {['TAB_SWITCH', 'FULLSCREEN_EXIT', 'PASTE_ATTEMPT', 'TERMINATED'].indexOf(ev.eventType) === -1 && String(ev.eventType)}
                                                        {ev.details && <div className="text-xs font-normal text-slate-500 mt-1 italic font-mono">{ev.details}</div>}
                                                    </div>
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        </>
                    ) : (
                        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400">
                            <Clock size={48} className="mb-4 opacity-20" />
                            <p className="text-sm font-medium">Select a candidate row from the table to view their real-time detailed timeline.</p>
                        </div>
                    )}
                </div>

            </main>
        </div>
    );
};

export default LiveMonitoring;
