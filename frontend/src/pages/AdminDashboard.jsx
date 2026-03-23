import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { LogOut, Users, UserPlus, Upload } from 'lucide-react';

const AdminDashboard = () => {
    const navigate = useNavigate();
    const user = JSON.parse(localStorage.getItem('user'));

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

    return (
        <div style={{ minHeight: '100vh', background: 'var(--background)' }}>
            <nav className="navbar">
                <div className="nav-brand" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Users size={24} /> Admin Portal
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <span style={{ fontWeight: 500 }}>{user?.name || user?.email}</span>
                    <button onClick={handleLogout} className="btn" style={{ background: '#fef2f2', color: 'var(--error)' }}>
                        <LogOut size={18} /> Logout
                    </button>
                </div>
            </nav>

            <div className="container">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
                    <h1 style={{ fontSize: '1.875rem', fontWeight: 700 }}>Dashboard Overview</h1>
                </div>

                <div className="dashboard-grid">
                    {/* Create User Form */}
                    <div className="glass-card">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.5rem' }}>
                            <UserPlus size={24} color="var(--primary)" />
                            <h3 style={{ fontSize: '1.25rem', fontWeight: 600 }}>Create New User</h3>
                        </div>

                        {message && <div className="alert alert-success">{message}</div>}
                        {error && <div className="alert alert-error">{error}</div>}

                        <form onSubmit={handleCreateUser}>
                            <div className="form-group">
                                <label className="form-label">Full Name</label>
                                <input
                                    type="text"
                                    className="form-input"
                                    placeholder="John Doe"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    required
                                />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Email Address</label>
                                <input
                                    type="email"
                                    className="form-input"
                                    placeholder="john@example.com"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    required
                                />
                            </div>
                            <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>Create User</button>
                        </form>
                    </div>

                    {/* Bulk Upload Placeholder */}
                    <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center', borderStyle: 'dashed', borderWidth: '2px', background: 'rgba(255,255,255,0.5)' }}>
                        <div style={{ background: '#f0f9ff', padding: '1rem', borderRadius: '50%', marginBottom: '1rem' }}>
                            <Upload size={32} color="var(--secondary)" />
                        </div>
                        <h3 style={{ fontSize: '1.25rem', fontWeight: 600, marginBottom: '0.5rem' }}>Bulk Upload Users</h3>
                        <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem', fontSize: '0.875rem' }}>Upload a CSV file containing user names and emails.</p>
                        <button className="btn" style={{ background: '#f8fafc', border: '1px solid var(--border)' }}>Select CSV File</button>
                    </div>
                </div>
            </div>
        </div>
    );
};
export default AdminDashboard;
