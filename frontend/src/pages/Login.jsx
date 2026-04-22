import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Terminal, Lock, Mail, Loader2, Eye, EyeOff } from 'lucide-react';

const Login = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    const handleLogin = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            const res = await axios.post('http://localhost:5000/api/auth/login', {
                email,
                password
            });

            localStorage.setItem('token', res.data.token);
            localStorage.setItem('user', JSON.stringify(res.data.user));

            if (res.data.user.role === 'ADMIN') {
                navigate('/admin');
            } else {
                navigate('/dashboard');
            }
        } catch (err) {
            setError(err.response?.data?.message || 'Login failed. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="flex min-h-screen bg-white font-sans text-slate-900 overflow-hidden">
            
            {/* Left Side: Visual / Branding (60%) */}
            <div className="hidden lg:flex lg:w-[60%] relative bg-slate-950 flex-col justify-end p-16">
                <img 
                    src="/login-bg.png" 
                    alt="CodeGen Background" 
                    className="absolute inset-0 w-full h-full object-cover opacity-60"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-transparent"></div>
                
                <div className="relative z-10 max-w-xl">
                    <h2 className="text-4xl md:text-5xl font-bold text-white mb-6 leading-tight tracking-tight">
                        Standardize your <br/> coding assessments.
                    </h2>
                    <p className="text-slate-300 text-lg md:text-xl font-light">
                        CodeGen provides a high-fidelity execution environment for enterprise-grade developer evaluation.
                    </p>
                </div>
            </div>

            {/* Right Side: Login Form (40%) */}
            <div className="w-full lg:w-[40%] flex flex-col items-center justify-center p-8 sm:p-12 md:p-16 bg-white relative">
                
                {/* Top Logo */}
                <div className="absolute top-8 left-8 sm:top-12 sm:left-12 flex items-center gap-3">
                    <div className="bg-slate-950 p-2 shadow-sm rounded-sm">
                        <Terminal size={20} className="text-white" />
                    </div>
                    <span className="text-lg font-bold text-slate-950 uppercase tracking-[0.15em]">CodeGen</span>
                </div>

                <div className="w-full max-w-[340px]">
                    
                    {/* Header */}
                    <div className="mb-10 w-full">
                        <h2 className="text-3xl font-medium text-slate-900 tracking-tight">Sign In</h2>
                    </div>

                    {error && (
                        <div className="p-3 mb-8 text-sm bg-red-50 text-red-600 border border-red-200 flex items-center gap-2">
                            <span className="w-1.5 h-1.5 bg-red-500 rounded-full"></span>
                            {error}
                        </div>
                    )}

                    {/* Form */}
                    <form onSubmit={handleLogin} className="space-y-8">
                        <div>
                            <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                                Email Address
                            </label>
                            <div className="relative">
                                <Mail size={18} className="absolute left-0 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="email"
                                    className="w-full pl-8 pr-0 py-2 border-0 border-b-2 border-slate-200 bg-transparent text-base font-mono font-medium focus:outline-none focus:ring-0 focus:border-slate-950 transition-colors"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    required
                                />
                            </div>
                        </div>

                        <div>
                            <div className="flex items-center justify-between mb-2">
                                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider">
                                    Password
                                </label>
                                <a href="#" className="text-xs font-medium text-slate-400 hover:text-slate-950 transition-colors">
                                    Forgot?
                                </a>
                            </div>
                            <div className="relative">
                                <Lock size={18} className="absolute left-0 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    className="w-full pl-8 pr-10 py-2 border-0 border-b-2 border-slate-200 bg-transparent text-base font-mono font-medium focus:outline-none focus:ring-0 focus:border-slate-950 transition-colors"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    required
                                />
                                <button
                                    type="button"
                                    className="absolute right-0 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-950 transition-colors"
                                    onClick={() => setShowPassword(!showPassword)}
                                >
                                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                </button>
                            </div>
                        </div>

                        <button 
                            type="submit" 
                            disabled={loading}
                            className="w-full mt-4 flex items-center justify-center gap-2 px-6 py-3.5 bg-slate-950 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-70 disabled:cursor-not-allowed transition-all"
                        >
                            {loading ? (
                                <Loader2 className="animate-spin" size={18} />
                            ) : (
                                <span>Sign In</span>
                            )}
                        </button>
                    </form>

                    <div className="mt-12 text-center text-sm text-slate-400">
                        Don't have an account?{' '}
                        <a href="#" className="font-semibold text-slate-950 hover:underline underline-offset-2">
                            Request access
                        </a>
                    </div>
                </div>
            </div>

        </div>
    );
};

export default Login;



