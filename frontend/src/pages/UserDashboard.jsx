import { useNavigate } from 'react-router-dom';
import { LogOut, Code, FileText, Award, PlayCircle } from 'lucide-react';

const UserDashboard = () => {
    const navigate = useNavigate();
    const user = JSON.parse(localStorage.getItem('user'));

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        navigate('/');
    };

    return (
        <div style={{ minHeight: '100vh', background: 'var(--background)' }}>
            <nav className="navbar">
                <div className="nav-brand" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Code size={24} /> Assessment Portal
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <span style={{ fontWeight: 500 }}>Welcome, {user?.name || user?.email}</span>
                    <button onClick={handleLogout} className="btn" style={{ background: '#fef2f2', color: 'var(--error)' }}>
                        <LogOut size={18} /> Logout
                    </button>
                </div>
            </nav>
        </div>
    );
};
export default UserDashboard;
