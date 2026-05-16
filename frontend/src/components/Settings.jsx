import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { User, Lock, Bell, Palette, MonitorSmartphone, ShieldCheck } from 'lucide-react';

const Settings = () => {
    const user = JSON.parse(localStorage.getItem('user')) || { name: 'Administrator', email: 'admin@codegen.io' };
    
    const [activeTab, setActiveTab] = useState('profile');
    
    const [formData, setFormData] = useState({
        name: user.name,
        email: user.email,
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
        emailNotifications: true,
        smsNotifications: false,
        theme: 'system'
    });

    const [message, setMessage] = useState('');

    useEffect(() => {
        const savedPrefs = JSON.parse(localStorage.getItem('preferences'));
        if (savedPrefs) {
            setFormData(prev => ({
                ...prev,
                emailNotifications: savedPrefs.emailNotifications ?? true,
                smsNotifications: savedPrefs.smsNotifications ?? false,
            }));
        }
    }, []);

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        setFormData({
            ...formData,
            [name]: type === 'checkbox' ? checked : value
        });
    };

    const handleSaveProfile = async (e) => {
        e.preventDefault();
        if (!user.id) {
            setMessage('Profile updated successfully (Mock Mode).');
            setTimeout(() => setMessage(''), 3000);
            return;
        }
        try {
            const response = await axios.put(`http://localhost:5000/api/users/${user.id}/profile`, {
                name: formData.name,
                email: formData.email
            });
            localStorage.setItem('user', JSON.stringify(response.data.user));
            setMessage('Profile updated successfully.');
        } catch (err) {
            setMessage(err.response?.data?.message || 'Failed to update profile.');
        }
        setTimeout(() => setMessage(''), 3000);
    };

    const handleSaveSecurity = async (e) => {
        e.preventDefault();
        if (formData.newPassword !== formData.confirmPassword) {
            setMessage('Passwords do not match.');
            setTimeout(() => setMessage(''), 3000);
            return;
        }
        if (!user.id) {
            setMessage('Security settings updated successfully (Mock Mode).');
            setFormData(prev => ({ ...prev, currentPassword: '', newPassword: '', confirmPassword: '' }));
            setTimeout(() => setMessage(''), 3000);
            return;
        }
        try {
            await axios.put(`http://localhost:5000/api/users/${user.id}/password`, {
                currentPassword: formData.currentPassword,
                newPassword: formData.newPassword
            });
            setMessage('Security settings updated successfully.');
            setFormData(prev => ({ ...prev, currentPassword: '', newPassword: '', confirmPassword: '' }));
        } catch (err) {
            setMessage(err.response?.data?.message || 'Failed to update password.');
        }
        setTimeout(() => setMessage(''), 3000);
    };

    const handleSavePreferences = (e) => {
        e.preventDefault();
        
        localStorage.setItem('preferences', JSON.stringify({
            emailNotifications: formData.emailNotifications,
            smsNotifications: formData.smsNotifications
        }));

        document.documentElement.classList.remove('dark');

        setMessage('Preferences updated successfully.');
        setTimeout(() => setMessage(''), 3000);
    };

    const tabs = [
        { id: 'profile', label: 'Profile Information', icon: <User size={16} /> },
        { id: 'security', label: 'Security', icon: <ShieldCheck size={16} /> },
        { id: 'preferences', label: 'Preferences', icon: <Palette size={16} /> },
    ];

    return (
        <div className="animate-in fade-in slide-in-from-bottom-2 duration-500 w-full max-w-5xl">
            <div className="flex flex-col md:flex-row gap-8">
                
                {/* Settings Sidebar */}
                <div className="w-full md:w-64 shrink-0">
                    <nav className="flex flex-col gap-1">
                        {tabs.map(tab => (
                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id)}
                                className={`flex items-center gap-3 px-4 py-3 text-sm font-medium rounded-sm transition-colors ${
                                    activeTab === tab.id 
                                        ? 'bg-slate-950 dark:bg-slate-800 text-white' 
                                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-slate-200'
                                }`}
                            >
                                <span className={activeTab === tab.id ? 'text-white' : 'text-slate-400 dark:text-slate-500'}>
                                    {tab.icon}
                                </span>
                                {tab.label}
                            </button>
                        ))}
                    </nav>
                </div>

                {/* Settings Content Area */}
                <div className="flex-1 bg-white border border-slate-200 shadow-sm rounded-sm p-8 transition-colors">
                    {message && (
                        <div className="mb-6 p-3 text-sm bg-stone-100 text-stone-800 border border-stone-200 flex items-center gap-2 font-mono rounded-sm">
                            <span className="w-1.5 h-1.5 bg-stone-500 rounded-full" />
                            {message}
                        </div>
                    )}

                    {/* Profile Tab */}
                    {activeTab === 'profile' && (
                        <div className="animate-in fade-in duration-300">
                            <h2 className="text-xl font-semibold text-slate-900 dark:text-white tracking-tight mb-6 transition-colors">Profile Information</h2>
                            <form onSubmit={handleSaveProfile} className="space-y-6">
                                <div className="flex items-center gap-6 pb-6 border-b border-slate-100 dark:border-slate-800 transition-colors">
                                    <div className="w-20 h-20 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center border border-slate-200 dark:border-slate-700 text-slate-400 dark:text-slate-500 transition-colors">
                                        <User size={32} />
                                    </div>
                                    <div>
                                        <button type="button" className="px-4 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 rounded-sm hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-sm">
                                            Change Avatar
                                        </button>
                                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">JPG, GIF or PNG. 1MB max.</p>
                                    </div>
                                </div>
                                
                                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Display Name</label>
                                        <input
                                            type="text"
                                            name="name"
                                            value={formData.name}
                                            onChange={handleChange}
                                            className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-950 dark:focus:ring-slate-500 focus:border-slate-950 dark:focus:border-slate-500 rounded-sm transition-colors"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Email Address</label>
                                        <input
                                            type="email"
                                            name="email"
                                            value={formData.email}
                                            onChange={handleChange}
                                            className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm font-mono focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-950 dark:focus:ring-slate-500 focus:border-slate-950 dark:focus:border-slate-500 rounded-sm transition-colors"
                                        />
                                    </div>
                                </div>
                                
                                <div className="pt-4 flex justify-end">
                                    <button type="submit" className="px-6 py-2.5 bg-slate-950 dark:bg-slate-800 text-white text-sm font-medium rounded-sm hover:bg-slate-800 dark:hover:bg-slate-700 transition-colors shadow-sm">
                                        Save Changes
                                    </button>
                                </div>
                            </form>
                        </div>
                    )}

                    {/* Security Tab */}
                    {activeTab === 'security' && (
                        <div className="animate-in fade-in duration-300">
                            <div className="flex items-center gap-3 mb-6">
                                <Lock className="text-slate-400 dark:text-slate-500 transition-colors" size={24} />
                                <h2 className="text-xl font-semibold text-slate-900 dark:text-white tracking-tight transition-colors">Security</h2>
                            </div>
                            
                            <form onSubmit={handleSaveSecurity} className="space-y-6">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Current Password</label>
                                    <input
                                        type="password"
                                        name="currentPassword"
                                        value={formData.currentPassword}
                                        onChange={handleChange}
                                        className="w-full max-w-md px-4 py-2.5 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-950 dark:focus:ring-slate-500 focus:border-slate-950 dark:focus:border-slate-500 rounded-sm transition-colors"
                                    />
                                </div>
                                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 transition-colors">
                                    <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">New Password</label>
                                    <input
                                        type="password"
                                        name="newPassword"
                                        value={formData.newPassword}
                                        onChange={handleChange}
                                        className="w-full max-w-md px-4 py-2.5 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-950 dark:focus:ring-slate-500 focus:border-slate-950 dark:focus:border-slate-500 rounded-sm transition-colors mb-4"
                                    />
                                    <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Confirm New Password</label>
                                    <input
                                        type="password"
                                        name="confirmPassword"
                                        value={formData.confirmPassword}
                                        onChange={handleChange}
                                        className="w-full max-w-md px-4 py-2.5 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-950 dark:focus:ring-slate-500 focus:border-slate-950 dark:focus:border-slate-500 rounded-sm transition-colors"
                                    />
                                </div>

                                <div className="pt-4 flex justify-end">
                                    <button type="submit" className="px-6 py-2.5 bg-slate-950 dark:bg-slate-800 text-white text-sm font-medium rounded-sm hover:bg-slate-800 dark:hover:bg-slate-700 transition-colors shadow-sm">
                                        Update Password
                                    </button>
                                </div>
                            </form>
                        </div>
                    )}

                    {/* Preferences Tab */}
                    {activeTab === 'preferences' && (
                        <div className="animate-in fade-in duration-300">
                            <h2 className="text-xl font-semibold text-slate-900 tracking-tight mb-6 transition-colors">Preferences</h2>
                            <form onSubmit={handleSavePreferences} className="space-y-8">
                                
                                {/* Notifications */}
                                <div>
                                    <h3 className="text-sm font-semibold text-slate-900 mb-4 flex items-center gap-2 transition-colors">
                                        <Bell size={16} className="text-slate-400" /> Notifications
                                    </h3>
                                    <div className="space-y-4">
                                        <label className="flex items-start gap-3 cursor-pointer group">
                                            <div className="flex items-center h-5">
                                                <input
                                                    type="checkbox"
                                                    name="emailNotifications"
                                                    checked={formData.emailNotifications}
                                                    onChange={handleChange}
                                                    className="w-4 h-4 text-slate-950 bg-slate-50 border-slate-300 rounded focus:ring-slate-950 focus:ring-1 transition-all cursor-pointer"
                                                />
                                            </div>
                                            <div>
                                                <p className="text-sm font-medium text-slate-900 group-hover:text-slate-700 transition-colors">Email Notifications</p>
                                                <p className="text-xs text-slate-500 transition-colors">Receive daily summaries and critical alerts via email.</p>
                                            </div>
                                        </label>
                                        <label className="flex items-start gap-3 cursor-pointer group">
                                            <div className="flex items-center h-5">
                                                <input
                                                    type="checkbox"
                                                    name="smsNotifications"
                                                    checked={formData.smsNotifications}
                                                    onChange={handleChange}
                                                    className="w-4 h-4 text-slate-950 bg-slate-50 border-slate-300 rounded focus:ring-slate-950 focus:ring-1 transition-all cursor-pointer"
                                                />
                                            </div>
                                            <div>
                                                <p className="text-sm font-medium text-slate-900 group-hover:text-slate-700 transition-colors">SMS Alerts</p>
                                                <p className="text-xs text-slate-500 transition-colors">Get text messages for high-priority platform events.</p>
                                            </div>
                                        </label>
                                    </div>
                                </div>

                                <div className="pt-4 flex justify-end">
                                    <button type="submit" className="px-6 py-2.5 bg-slate-950 text-white text-sm font-medium rounded-sm hover:bg-slate-800 transition-colors shadow-sm">
                                        Save Preferences
                                    </button>
                                </div>
                            </form>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default Settings;
