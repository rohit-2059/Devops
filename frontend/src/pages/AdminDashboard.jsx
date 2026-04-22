import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { LogOut, Users, UserPlus, Upload, LayoutDashboard, ClipboardList, Settings, Terminal, ChevronLeft, ChevronRight } from 'lucide-react';
import TestManagement from '../components/TestManagement';

const AdminDashboard = () => {
    const navigate = useNavigate();
    const user = JSON.parse(localStorage.getItem('user'));

    const [activeTab, setActiveTab] = useState('tests');
    const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
    
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        navigate('/');
    };

    const handleCreateUser = async (e) => {
        e.preventDefault();
        setMessage('');
        setError('');

        try {
            const res = await axios.post('http://localhost:5000/api/users', { name, email });
            setMessage(`User ${res.data.user.name} created! Password: ${res.data.generatedPassword}`);
            setName('');
            setEmail('');
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to create user');
        }
    };

    const navItems = [
        { id: 'overview', label: 'Dashboard', icon: <LayoutDashboard size={20} /> },
        { id: 'tests', label: 'Test Management', icon: <ClipboardList size={20} /> },
        { id: 'users', label: 'User Directory', icon: <Users size={20} /> },
        { id: 'settings', label: 'Settings', icon: <Settings size={20} /> }
    ];

    return (
        <div className="min-h-screen bg-[#f9fafb] flex text-slate-900 font-sans">
            {/* Collapsible Sidebar */}
            <aside className={`bg-white border-r border-slate-200 fixed inset-y-0 left-0 flex flex-col z-20 transition-all duration-300 ${isSidebarCollapsed ? 'w-[72px]' : 'w-64'}`}>
                
                {/* Header / Logo */}
                <div className={`h-[72px] flex items-center border-b border-slate-100 ${isSidebarCollapsed ? 'justify-center' : 'px-6 gap-3'}`}>
                    <div className="bg-slate-950 p-2 shadow-sm shrink-0 flex items-center justify-center">
                        <Terminal size={18} className="text-white" />
                    </div>
                    {!isSidebarCollapsed && (
                        <span className="text-lg font-bold text-slate-950 uppercase tracking-[0.15em] whitespace-nowrap overflow-hidden">
                            CodeGen
                        </span>
                    )}
                </div>
                
                {/* Collapse Toggle */}
                <button 
                    onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
                    className="absolute -right-3.5 top-[22px] bg-white border border-slate-200 rounded-full p-1.5 hover:bg-slate-50 transition-colors shadow-sm text-slate-400 hover:text-slate-900 z-30"
                >
                    {isSidebarCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
                </button>
                
                {/* Navigation Menu */}
                <div className={`flex-1 overflow-y-auto overflow-x-hidden flex flex-col gap-1.5 ${isSidebarCollapsed ? 'px-2 py-6' : 'px-4 py-6'}`}>
                    {!isSidebarCollapsed && <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 px-3">Menu</div>}
                    
                    {navItems.map((item) => (
                        <button
                            key={item.id}
                            onClick={() => setActiveTab(item.id)}
                            title={isSidebarCollapsed ? item.label : ''}
                            className={`w-full flex items-center rounded-md font-medium transition-colors ${
                                isSidebarCollapsed ? 'justify-center py-3' : 'gap-3 px-3 py-2.5 text-sm'
                            } ${
                                activeTab === item.id 
                                    ? 'bg-slate-950 text-white' 
                                    : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
                            }`}
                        >
                            <span className={`shrink-0 ${activeTab === item.id ? 'text-white' : 'text-slate-400 group-hover:text-slate-600'}`}>
                                {item.icon}
                            </span>
                            {!isSidebarCollapsed && (
                                <span className="whitespace-nowrap">{item.label}</span>
                            )}
                        </button>
                    ))}
                </div>

                {/* Footer Profile */}
                <div className={`border-t border-slate-100 p-4 flex flex-col ${isSidebarCollapsed ? 'items-center' : ''}`}>
                    {!isSidebarCollapsed ? (
                        <>
                            <div className="bg-slate-50 rounded-md p-3 mb-4 border border-slate-200/50">
                                <div className="font-semibold text-xs text-slate-900 truncate">{user?.name || 'Administrator'}</div>
                                <div className="text-[10px] text-slate-500 font-mono truncate mt-0.5">{user?.email || 'admin@codegen.io'}</div>
                            </div>
                            <button 
                                onClick={handleLogout} 
                                className="w-full flex justify-center items-center gap-2 px-4 py-2 border border-slate-200 rounded-md text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
                            >
                                <LogOut size={16} /> <span className="block">Log Out</span>
                            </button>
                        </>
                    ) : (
                        <button 
                            onClick={handleLogout} 
                            title="Log Out"
                            className="w-10 h-10 flex justify-center items-center rounded-md text-slate-400 hover:bg-slate-50 hover:text-slate-900 transition-colors"
                        >
                            <LogOut size={18} />
                        </button>
                    )}
                </div>
            </aside>

            {/* Main Content Area */}
            <main className={`flex-1 transition-all duration-300 min-h-screen ${isSidebarCollapsed ? 'ml-[72px]' : 'ml-64'}`}>
                <header className="h-[72px] px-8 border-b border-slate-200 bg-white sticky top-0 z-10 flex items-center justify-between">
                    <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
                        {navItems.find(item => item.id === activeTab)?.label}
                    </h1>
                </header>

                <div className="p-8 max-w-[1400px] mx-auto">
                    {/* Dashboard Overview Tab */}
                    {activeTab === 'overview' && (
                        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500">
                            <div className="grid grid-cols-[repeat(auto-fit,minmax(350px,1fr))] gap-6">
                                {/* Create User Form */}
                                <div className="bg-white border border-slate-200 rounded-md p-8 shadow-sm">
                                    <div className="flex items-center gap-3 mb-6">
                                        <div className="w-10 h-10 rounded-sm bg-slate-100 flex items-center justify-center text-slate-900 border border-slate-200">
                                            <UserPlus size={20} />
                                        </div>
                                        <h3 className="text-lg font-semibold text-slate-900 tracking-tight">Create Candidate</h3>
                                    </div>

                                    {message && <div className="p-3 mb-6 text-sm bg-stone-100 text-stone-800 border border-stone-200 flex items-center gap-2 font-mono"><span className="w-1.5 h-1.5 bg-stone-500 rounded-full" />{message}</div>}
                                    {error && <div className="p-3 mb-6 text-sm bg-red-50 text-red-600 border border-red-200 flex items-center gap-2"><span className="w-1.5 h-1.5 bg-red-500 rounded-full" />{error}</div>}

                                    <form onSubmit={handleCreateUser} className="space-y-5">
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Full Name</label>
                                            <input
                                                type="text"
                                                className="w-full px-4 py-2 bg-transparent border-0 border-b border-slate-300 text-sm font-medium transition-all focus:outline-none focus:border-slate-950 focus:ring-0 rounded-none"
                                                placeholder="John Doe"
                                                value={name}
                                                onChange={(e) => setName(e.target.value)}
                                                required
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Email Address</label>
                                            <input
                                                type="email"
                                                className="w-full px-4 py-2 bg-transparent border-0 border-b border-slate-300 font-mono text-sm font-medium transition-all focus:outline-none focus:border-slate-950 focus:ring-0 rounded-none"
                                                placeholder="john@example.com"
                                                value={email}
                                                onChange={(e) => setEmail(e.target.value)}
                                                required
                                            />
                                        </div>
                                        <button type="submit" className="w-full mt-4 flex items-center justify-center px-4 py-2.5 font-semibold transition-all text-sm gap-2 bg-slate-950 text-white hover:bg-slate-800 rounded-sm">
                                            Provision Account
                                        </button>
                                    </form>
                                </div>

                                {/* Bulk Upload Placeholder */}
                                <div className="bg-slate-50/50 border border-slate-200 hover:border-slate-400 rounded-md p-8 flex flex-col justify-center items-center text-center transition-colors">
                                    <div className="bg-white shadow-sm border border-slate-200 p-4 rounded-sm mb-5">
                                        <Upload size={28} className="text-slate-400" />
                                    </div>
                                    <h3 className="text-lg font-semibold mb-2 text-slate-900 tracking-tight">Bulk Import via CSV</h3>
                                    <p className="text-slate-500 mb-6 text-sm max-w-xs">Upload a structured dataset to provision multiple accounts instantly.</p>
                                    <button className="flex items-center justify-center px-6 py-2.5 font-medium transition-all border border-slate-300 text-sm gap-2 bg-white hover:bg-slate-50 text-slate-900 rounded-sm">
                                        Select CSV File
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Tests Tab */}
                    {activeTab === 'tests' && (
                        <div className="animate-in fade-in slide-in-from-bottom-2 duration-500">
                            <TestManagement />
                        </div>
                    )}

                    {/* Users / Settings Placeholders */}
                    {(activeTab === 'users' || activeTab === 'settings') && (
                        <div className="flex flex-col items-center justify-center py-32 text-center animate-in fade-in slide-in-from-bottom-2 duration-500">
                            <div className="w-16 h-16 bg-white border border-slate-200 shadow-sm rounded-sm flex items-center justify-center mb-6 text-slate-400">
                                {activeTab === 'users' ? <Users size={28} /> : <Settings size={28} />}
                            </div>
                            <h2 className="text-2xl font-light text-slate-900 mb-3 tracking-tight">Module Under Construction</h2>
                            <p className="text-slate-500 text-sm max-w-md">This operational view is currently being integrated into the main pipeline.</p>
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
};

export default AdminDashboard;


