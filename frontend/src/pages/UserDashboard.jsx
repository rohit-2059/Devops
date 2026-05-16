import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
    LogOut, Code, PlayCircle, Trophy, Clock, CalendarClock,
    CheckCircle2, TimerOff, Zap, ChevronRight, BookOpen, AlertCircle
} from 'lucide-react';

/* ─── helpers ─────────────────────────────────────────────────── */

const formatIST = (dateLike) => {
    if (!dateLike) return '—';
    return new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit', hour12: true,
    }).format(new Date(dateLike));
};

/** Compute ms difference and format as Xd Xh Xm Xs */
const formatCountdown = (targetMs) => {
    const diff = targetMs - Date.now();
    if (diff <= 0) return '00:00:00';
    const totalSec = Math.floor(diff / 1000);
    const d = Math.floor(totalSec / 86400);
    const h = Math.floor((totalSec % 86400) / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    if (d > 0) return `${d}d ${h}h ${m}m`;
    return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
};

/** Derive schedule status from test dates */
const deriveScheduleStatus = (a) => {
    // If already set by backend, trust it (re-evaluated client-side for real-time)
    const now = Date.now();
    const { startDate, endDate } = a.test;
    if (a.status === 'COMPLETED') return 'COMPLETED';
    if (startDate && now < new Date(startDate).getTime()) return 'UPCOMING';
    if (endDate && now > new Date(endDate).getTime()) return 'OVER';
    return 'LIVE';
};

/* ─── Sub-components ──────────────────────────────────────────── */

const TabButton = ({ label, count, active, onClick, icon: Icon, color }) => (
    <button
        onClick={onClick}
        className={`flex items-center gap-2 px-5 py-3 rounded-xl font-semibold text-sm transition-all border ${
            active
                ? `bg-white shadow-md border-slate-200 ${color}`
                : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-white/60'
        }`}
    >
        <Icon size={16} />
        {label}
        {count > 0 && (
            <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                active ? 'bg-slate-200 text-black' : 'bg-slate-200 text-slate-600'
            }`}>{count}</span>
        )}
    </button>
);

const CountdownBadge = ({ targetMs, prefix = 'Starts in', colorClass }) => {
    const [display, setDisplay] = useState(formatCountdown(targetMs));

    useEffect(() => {
        const id = setInterval(() => setDisplay(formatCountdown(targetMs)), 1000);
        return () => clearInterval(id);
    }, [targetMs]);

    return (
        <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full ${colorClass}`}>
            <Clock size={11} />
            {prefix} {display}
        </span>
    );
};

const TestCard = ({ assignment, onStart, onView }) => {
    const status = deriveScheduleStatus(assignment);
    const t = assignment.test;

    const statusConfig = {
        UPCOMING: {
            badge: <CountdownBadge targetMs={new Date(t.startDate).getTime()} prefix="Starts in" colorClass="bg-amber-100 text-amber-700" />,
            border: 'border-amber-200 hover:border-amber-300',
            accent: 'bg-amber-50',
        },
        LIVE: {
            badge: (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full bg-slate-100 text-black">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-500 animate-pulse" />
                    LIVE
                </span>
            ),
            border: 'border-slate-200 hover:border-emerald-300',
            accent: 'bg-slate-50',
        },
        OVER: {
            badge: (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full bg-rose-100 text-rose-600">
                    <TimerOff size={11} /> Time Expired
                </span>
            ),
            border: 'border-rose-100',
            accent: 'bg-rose-50/40',
        },
        COMPLETED: {
            badge: (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">
                    <CheckCircle2 size={11} /> Submitted
                </span>
            ),
            border: 'border-slate-200 hover:border-slate-300',
            accent: 'bg-slate-50',
        },
    };

    const cfg = statusConfig[status] || statusConfig.COMPLETED;

    return (
        <div className={`bg-white border rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all ${cfg.border}`}>
            {/* Card header accent bar */}
            <div className={`h-1.5 w-full ${
                status === 'LIVE' ? 'bg-gradient-to-r from-emerald-400 to-teal-400' :
                status === 'UPCOMING' ? 'bg-gradient-to-r from-amber-400 to-orange-400' :
                status === 'OVER' ? 'bg-gradient-to-r from-rose-300 to-rose-400' :
                'bg-gradient-to-r from-slate-300 to-slate-400'
            }`} />

            <div className="p-6">
                {/* Title + badge row */}
                <div className="flex justify-between items-start gap-3 mb-3">
                    <h3 className="text-base font-bold text-slate-900 leading-snug line-clamp-2">{t.title}</h3>
                    {cfg.badge}
                </div>

                {/* Description */}
                <p className="text-slate-500 text-sm mb-4 line-clamp-2 leading-relaxed">
                    {t.description || 'No description provided.'}
                </p>

                {/* Meta row */}
                <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-slate-500 mb-5 pb-4 border-b border-slate-100">
                    <span className="flex items-center gap-1.5">
                        <Clock size={13} className="text-slate-400" />
                        {t.duration || 60} mins
                    </span>
                    <span className="flex items-center gap-1.5">
                        <BookOpen size={13} className="text-slate-400" />
                        {t._count?.questions || 0} questions
                    </span>
                    {status === 'COMPLETED' && assignment.score !== null && (
                        <span className="flex items-center gap-1.5 text-slate-900 font-bold">
                            <Trophy size={13} /> {t.resultsPublished ? `Score: ${assignment.score}` : 'Score: Awaiting Release'}
                        </span>
                    )}
                    {status === 'UPCOMING' && t.startDate && (
                        <span className="flex items-center gap-1.5">
                            <CalendarClock size={13} className="text-amber-500" />
                            Opens: {formatIST(t.startDate)}
                        </span>
                    )}
                    {(status === 'LIVE' || status === 'OVER') && t.endDate && (
                        <span className="flex items-center gap-1.5">
                            <CalendarClock size={13} className="text-slate-400" />
                            Closes: {formatIST(t.endDate)}
                        </span>
                    )}
                </div>

                {/* Time remaining for LIVE tests with endDate */}
                {status === 'LIVE' && t.endDate && (
                    <div className="mb-4">
                        <CountdownBadge
                            targetMs={new Date(t.endDate).getTime()}
                            prefix="Closes in"
                            colorClass="bg-slate-50 text-black border border-slate-200"
                        />
                    </div>
                )}

                {/* CTA Button */}
                {status === 'LIVE' && (
                    <button
                        onClick={onStart}
                        className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-sm text-white bg-gradient-to-br from-slate-900 to-violet-600 hover:from-slate-500 hover:to-violet-500 shadow-sm hover:shadow-slate-300 hover:-translate-y-px transition-all"
                    >
                        <PlayCircle size={17} /> Start Test
                        <ChevronRight size={15} className="ml-auto opacity-70" />
                    </button>
                )}
                {status === 'UPCOMING' && (
                    <div className="w-full flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-semibold text-sm text-amber-700 bg-amber-50 border border-amber-200 cursor-default select-none">
                        <CalendarClock size={16} /> Not available yet
                    </div>
                )}
                {(status === 'COMPLETED' || status === 'OVER') && (
                    <button
                        onClick={onView}
                        disabled={status === 'COMPLETED' && !t.resultsPublished}
                        className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-sm text-slate-700 bg-slate-100 hover:bg-slate-200 hover:-translate-y-px transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        <CheckCircle2 size={17} />
                        {status === 'OVER' && assignment.status !== 'COMPLETED' ? 'View (Expired)' : (status === 'COMPLETED' && !t.resultsPublished ? 'Awaiting Admin Release' : 'View Results')}
                    </button>
                )}
            </div>
        </div>
    );
};

const EmptyState = ({ tab }) => {
    const configs = {
        upcoming: { icon: CalendarClock, label: 'No upcoming tests', sub: "You're all caught up! New tests will appear here when scheduled." },
        live: { icon: Zap, label: 'No active tests right now', sub: 'Check back later or look in the Upcoming tab for scheduled tests.' },
        completed: { icon: CheckCircle2, label: 'No completed tests yet', sub: 'Tests you finish will appear here with your scores.' },
    };
    const { icon: Icon, label, sub } = configs[tab];
    return (
        <div className="col-span-full flex flex-col items-center justify-center py-20 text-center">
            <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center mb-4 text-slate-400">
                <Icon size={28} />
            </div>
            <p className="font-semibold text-slate-700 text-base mb-1">{label}</p>
            <p className="text-slate-400 text-sm max-w-xs">{sub}</p>
        </div>
    );
};

/* ─── Main Component ──────────────────────────────────────────── */

const UserDashboard = () => {
    const navigate = useNavigate();
    const user = JSON.parse(localStorage.getItem('user'));
    const [assignments, setAssignments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('live');
    const [tick, setTick] = useState(0); // forces re-classification every 30s

    const fetchAssignedTests = useCallback(async () => {
        if (!user?.id) { setLoading(false); return; }
        try {
            const res = await axios.get(`http://localhost:5000/api/tests/assigned/${user.id}`);
            setAssignments(res.data.assignments || []);
        } catch (err) {
            console.error('Failed to fetch assigned tests', err);
        } finally {
            setLoading(false);
        }
    }, [user?.id]);

    useEffect(() => {
        fetchAssignedTests();
    }, [fetchAssignedTests]);

    // Re-derive statuses every 30s so cards switch tabs automatically
    useEffect(() => {
        const id = setInterval(() => setTick((t) => t + 1), 30000);
        return () => clearInterval(id);
    }, []);

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        navigate('/');
    };

    // Re-compute schedule statuses on every tick
    const classified = assignments.map((a) => ({ ...a, _derived: deriveScheduleStatus(a) }));

    const upcomingList  = classified.filter((a) => a._derived === 'UPCOMING');
    const liveList      = classified.filter((a) => a._derived === 'LIVE');
    const completedList = classified.filter((a) => a._derived === 'COMPLETED' || a._derived === 'OVER');

    const tabs = [
        { id: 'live',      label: 'Live',      icon: Zap,           color: 'text-slate-900', list: liveList },
        { id: 'upcoming',  label: 'Upcoming',   icon: CalendarClock, color: 'text-amber-600',   list: upcomingList },
        { id: 'completed', label: 'Completed',  icon: CheckCircle2,  color: 'text-slate-600',   list: completedList },
    ];

    const currentList = tabs.find((t) => t.id === activeTab)?.list || [];

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 via-slate-100 to-slate-50/30">
            {/* Navbar */}
            <nav className="bg-white/80 backdrop-blur border-b border-slate-200 px-8 py-4 flex justify-between items-center sticky top-0 z-20">
                <div className="text-xl font-black text-slate-900 flex items-center gap-2 tracking-tight">
                    <Code size={22} /> Antigravity
                </div>
                <div className="flex items-center gap-4">
                    <button
                        onClick={() => alert("Contact Admin: support@antigravity.com")}
                        className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-xl font-semibold text-sm text-slate-600 bg-white hover:bg-slate-50 transition-colors border border-slate-200"
                    >
                        Contact Admin
                    </button>
                    <div className="text-right hidden sm:block">
                        <p className="text-sm font-semibold text-slate-800">{user?.name || user?.email}</p>
                        <p className="text-xs text-slate-400">Candidate Portal</p>
                    </div>
                    <button
                        onClick={handleLogout}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl font-semibold text-sm text-rose-600 bg-rose-50 hover:bg-rose-100 transition-colors border border-rose-100"
                    >
                        <LogOut size={16} /> Logout
                    </button>
                </div>
            </nav>

            <div className="max-w-6xl mx-auto px-6 py-10">
                {/* Page Header */}
                <div className="mb-8">
                    <h1 className="text-3xl font-black text-slate-900 tracking-tight">My Assessments</h1>
                    <p className="text-slate-500 mt-1 text-sm">All tests assigned to you are shown here, grouped by status.</p>
                </div>

                {loading ? (
                    <div className="flex flex-col items-center justify-center py-24 text-slate-400">
                        <div className="w-10 h-10 border-4 border-slate-300 border-t-slate-900 rounded-full animate-spin mb-4" />
                        <p className="text-sm font-medium">Loading your tests...</p>
                    </div>
                ) : assignments.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center">
                        <AlertCircle size={40} className="text-slate-300 mx-auto mb-4" />
                        <p className="font-semibold text-slate-600">No tests assigned to you yet.</p>
                        <p className="text-slate-400 text-sm mt-1">Contact your administrator to get assigned.</p>
                    </div>
                ) : (
                    <>
                        {/* Tab Navigation */}
                        <div className="flex items-center gap-2 p-1.5 bg-slate-100/80 rounded-2xl mb-8 w-fit">
                            {tabs.map((tab) => (
                                <TabButton
                                    key={tab.id}
                                    label={tab.label}
                                    count={tab.list.length}
                                    active={activeTab === tab.id}
                                    onClick={() => setActiveTab(tab.id)}
                                    icon={tab.icon}
                                    color={tab.color}
                                />
                            ))}
                        </div>

                        {/* Cards Grid */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                            {currentList.length === 0 ? (
                                <EmptyState tab={activeTab} />
                            ) : (
                                currentList.map((a) => (
                                    <TestCard
                                        key={a.id}
                                        assignment={a}
                                        onStart={() => navigate(`/test-preview?testId=${a.test.id}&assignmentId=${a.id}`)}
                                        onView={() => navigate(`/test-result?assignmentId=${a.id}`)}
                                    />
                                ))
                            )}
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};

export default UserDashboard;
