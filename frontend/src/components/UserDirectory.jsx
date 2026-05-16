import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Search, MoreVertical, Loader2, User, Mail, Shield, AlertCircle } from 'lucide-react';

const UserDirectory = () => {
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [actionMenuOpen, setActionMenuOpen] = useState(null);
    
    // Edit Modal State
    const [editingUser, setEditingUser] = useState(null);
    const [editFormData, setEditFormData] = useState({ name: '', email: '' });
    const [editLoading, setEditLoading] = useState(false);

    useEffect(() => {
        fetchUsers();
    }, []);

    const toggleActionMenu = (userId) => {
        setActionMenuOpen(actionMenuOpen === userId ? null : userId);
    };

    const handleDeleteUser = async (userId) => {
        if (!window.confirm("Are you sure you want to delete this candidate?")) return;
        try {
            await axios.delete(`http://localhost:5000/api/users/${userId}`);
            setUsers(users.filter(user => user.id !== userId));
            setActionMenuOpen(null);
        } catch (err) {
            console.error('Failed to delete user:', err);
            alert("Failed to delete user.");
        }
    };

    const handleEditClick = (user) => {
        setEditingUser(user);
        setEditFormData({ name: user.name, email: user.email });
        setActionMenuOpen(null);
    };

    const handleEditSubmit = async (e) => {
        e.preventDefault();
        setEditLoading(true);
        try {
            const response = await axios.put(`http://localhost:5000/api/users/${editingUser.id}/profile`, editFormData);
            
            // Update local state
            setUsers(users.map(u => u.id === editingUser.id ? { ...u, name: response.data.user.name, email: response.data.user.email } : u));
            setEditingUser(null);
        } catch (err) {
            console.error('Failed to update user:', err);
            alert(err.response?.data?.message || 'Failed to update user profile.');
        } finally {
            setEditLoading(false);
        }
    };

    const fetchUsers = async () => {
        try {
            setLoading(true);
            const response = await axios.get('http://localhost:5000/api/users');
            setUsers(response.data.users || []);
            setError(null);
        } catch (err) {
            console.error('Failed to fetch users:', err);
            setError('Failed to load user directory. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const filteredUsers = users.filter(user => 
        user.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        user.email.toLowerCase().includes(searchQuery.toLowerCase())
    );

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center py-32">
                <Loader2 size={32} className="text-slate-400 animate-spin mb-4" />
                <p className="text-slate-500 text-sm">Loading user directory...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="flex flex-col items-center justify-center py-32 text-center">
                <div className="w-16 h-16 bg-red-50 border border-red-200 rounded-sm flex items-center justify-center mb-6 text-red-500">
                    <AlertCircle size={28} />
                </div>
                <h2 className="text-xl font-medium text-slate-900 mb-2">Error Loading Data</h2>
                <p className="text-slate-500 text-sm max-w-md">{error}</p>
                <button 
                    onClick={fetchUsers}
                    className="mt-6 px-4 py-2 bg-slate-900 text-white rounded-sm text-sm font-medium hover:bg-slate-800 transition-colors"
                >
                    Try Again
                </button>
            </div>
        );
    }

    return (
        <div className="animate-in fade-in slide-in-from-bottom-2 duration-500 space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div className="relative w-full sm:w-96">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Search size={16} className="text-slate-400" />
                    </div>
                    <input
                        type="text"
                        placeholder="Search by name or email..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="block w-full pl-10 pr-3 py-2 border border-slate-200 rounded-sm leading-5 bg-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-950 focus:border-slate-950 sm:text-sm transition-colors"
                    />
                </div>
                <div className="text-sm text-slate-500 font-medium">
                    Total Users: <span className="text-slate-900">{filteredUsers.length}</span>
                </div>
            </div>

            <div className="bg-white border border-slate-200 shadow-sm rounded-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200">
                        <thead className="bg-slate-50">
                            <tr>
                                <th scope="col" className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                                    User Info
                                </th>
                                <th scope="col" className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                                    Contact
                                </th>
                                <th scope="col" className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                                    Role
                                </th>
                                <th scope="col" className="relative px-6 py-3">
                                    <span className="sr-only">Actions</span>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-slate-200">
                            {filteredUsers.length > 0 ? (
                                filteredUsers.map((user) => (
                                    <tr key={user.id} className="hover:bg-slate-50/50 transition-colors">
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="flex items-center">
                                                <div className="flex-shrink-0 h-10 w-10 bg-slate-100 border border-slate-200 rounded-sm flex items-center justify-center text-slate-500">
                                                    <User size={18} />
                                                </div>
                                                <div className="ml-4">
                                                    <div className="text-sm font-medium text-slate-900">{user.name}</div>
                                                    <div className="text-xs text-slate-500 font-mono">ID: {user.id}</div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="flex items-center text-sm text-slate-600">
                                                <Mail size={14} className="mr-2 text-slate-400" />
                                                <span className="font-mono text-xs">{user.email}</span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">
                                                <Shield size={12} />
                                                Candidate
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium relative">
                                            <button 
                                                onClick={() => toggleActionMenu(user.id)}
                                                className="text-slate-400 hover:text-slate-600 transition-colors p-1"
                                            >
                                                <MoreVertical size={16} />
                                            </button>
                                            
                                            {actionMenuOpen === user.id && (
                                                <div className="absolute right-8 top-4 w-40 bg-white border border-slate-200 shadow-lg rounded-sm z-10 py-1 flex flex-col text-left">
                                                    <button 
                                                        className="px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 text-left transition-colors"
                                                        onClick={() => handleEditClick(user)}
                                                    >
                                                        Edit Profile
                                                    </button>
                                                    <button 
                                                        className="px-4 py-2 text-xs font-medium text-red-600 hover:bg-red-50 text-left transition-colors"
                                                        onClick={() => handleDeleteUser(user.id)}
                                                    >
                                                        Delete Candidate
                                                    </button>
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan="4" className="px-6 py-12 text-center">
                                        <div className="flex flex-col items-center justify-center text-slate-400">
                                            <Search size={32} className="mb-3 text-slate-300" />
                                            <p className="text-slate-500 font-medium">No users found</p>
                                            <p className="text-slate-400 text-sm mt-1">Try adjusting your search query.</p>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Edit User Modal */}
            {editingUser && (
                <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-md shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                        <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                            <h3 className="text-lg font-semibold text-slate-900">Edit Candidate Profile</h3>
                            <button 
                                onClick={() => setEditingUser(null)}
                                className="text-slate-400 hover:text-slate-600 transition-colors"
                            >
                                &times;
                            </button>
                        </div>
                        <form onSubmit={handleEditSubmit} className="p-6 space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Display Name</label>
                                <input
                                    type="text"
                                    value={editFormData.name}
                                    onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })}
                                    className="w-full px-4 py-2 bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:outline-none focus:ring-1 focus:ring-slate-950 focus:border-slate-950 rounded-sm transition-colors"
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Email Address</label>
                                <input
                                    type="email"
                                    value={editFormData.email}
                                    onChange={(e) => setEditFormData({ ...editFormData, email: e.target.value })}
                                    className="w-full px-4 py-2 bg-slate-50 border border-slate-200 text-sm font-mono focus:bg-white focus:outline-none focus:ring-1 focus:ring-slate-950 focus:border-slate-950 rounded-sm transition-colors"
                                    required
                                />
                            </div>
                            <div className="pt-4 flex justify-end gap-3">
                                <button 
                                    type="button"
                                    onClick={() => setEditingUser(null)}
                                    className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 border border-slate-200 rounded-sm transition-colors"
                                >
                                    Cancel
                                </button>
                                <button 
                                    type="submit"
                                    disabled={editLoading}
                                    className="px-4 py-2 text-sm font-medium text-white bg-slate-950 hover:bg-slate-800 rounded-sm transition-colors disabled:opacity-50 flex items-center gap-2"
                                >
                                    {editLoading && <Loader2 size={14} className="animate-spin" />}
                                    Save Changes
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default UserDirectory;
