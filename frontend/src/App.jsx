import { Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import AdminDashboard from './pages/AdminDashboard';
import UserDashboard from './pages/UserDashboard';
import TestInterface from './pages/TestInterface';
import TestResult from './pages/TestResult';
import CodeEditor from './pages/CodeEditor';
import LiveMonitoring from './pages/LiveMonitoring';
import TestResultsAdmin from './pages/TestResultsAdmin'; // Added import

// Simple Auth guard
const ProtectedRoute = ({ children, allowedRoles }) => {
  const token = localStorage.getItem('token');
  const userStr = localStorage.getItem('user');

  if (!token || !userStr) return <Navigate to="/" />;

  const user = JSON.parse(userStr);
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/" />;
  }

  return children;
};

function App() {
  return (
    <Routes>
      <Route path="/" element={<Login />} />
      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={['ADMIN']}>
            <AdminDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute allowedRoles={['USER', 'ADMIN']}>
            <UserDashboard />
          </ProtectedRoute>
        }
      />
      <Route path="/test-preview" element={<TestInterface />} />
      <Route path="/test-result" element={<TestResult />} />
      <Route path="/editor" element={<CodeEditor />} />
      <Route path="/editor/:questionId" element={<CodeEditor />} />
      <Route 
        path="/admin/live/:testId" 
        element={
          <ProtectedRoute allowedRoles={['ADMIN']}>
            <LiveMonitoring />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/admin/test/:testId/results" 
        element={
          <ProtectedRoute allowedRoles={['ADMIN']}>
            <TestResultsAdmin />
          </ProtectedRoute>
        } 
      />
    </Routes>
  );
}

export default App;
