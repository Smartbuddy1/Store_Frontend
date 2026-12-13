import React, { lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import Login from './pages/Login';

const Layout = lazy(() => import('./components/Layout'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const ItemMaster = lazy(() => import('./pages/ItemMaster'));
const StockIn = lazy(() => import('./pages/StockIn'));
const StockOut = lazy(() => import('./pages/StockOut'));
const SiteOut = lazy(() => import('./pages/SiteOut'));
const CurrentStock = lazy(() => import('./pages/CurrentStock'));
const Masters = lazy(() => import('./pages/Masters'));
const Tools = lazy(() => import('./pages/Tools'));
const Alerts = lazy(() => import('./pages/Alerts'));
const SiteDispatch = lazy(() => import('./pages/SiteDispatch'));
const KitsMaster = lazy(() => import('./pages/KitsMaster'));
const Requisition = lazy(() => import('./pages/Requisition'));

// Optional: Protected Route Wrapper if you want to keep authentication logic
const ProtectedRoute = ({ children }) => {
  const { user, loading } = useAuth();
  
  if (loading) return <div className="flex h-screen items-center justify-center">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  
  return children;
};

function App() {
  return (
    <AuthProvider>
      <Router basename={import.meta.env.VITE_BASE_PATH || '/'} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          {/* Public Routes */}
          <Route path="/login" element={<Login />} />
          
          {/* Protected Layout Routes */}
          <Route path="/" element={
            <ProtectedRoute>
              <Suspense fallback={<p role="status">Loading…</p>}>
                <Layout />
              </Suspense>
            </ProtectedRoute>
          }>
            {/* Redirect / to /dashboard */}
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<Dashboard />} />
            
            {/* Add more template routes here */}
            <Route path="item-master" element={<ItemMaster />} />
            <Route path="stock-in" element={<StockIn />} />
            <Route path="stock-out" element={<StockOut />} />
            <Route path="site-out" element={<SiteOut />} />
            <Route path="site-dispatch" element={<SiteDispatch />} />
            <Route path="current-stock" element={<CurrentStock />} />
            <Route path="tools" element={<Tools />} />
            <Route path="alerts" element={<Alerts />} />
            <Route path="masters" element={<Masters />} />
            <Route path="kits-master" element={<KitsMaster />} />
            <Route path="requisition" element={<Requisition />} />
          </Route>
          
          {/* Fallback */}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </Router>
      <Toaster
        position="top-right"
        toastOptions={{ style: { background: 'var(--surface-bg)', color: 'var(--text-primary)', border: '1px solid var(--border-color)' } }}
      />
    </AuthProvider>
  );
}

export default App;
