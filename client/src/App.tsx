import React, { useState, useEffect } from 'react';
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useNavigate,
} from 'react-router-dom';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { SuperAdminPage } from './pages/SuperAdminPage';
import { HomePage } from './pages/HomePage';
import { AboutPage } from './pages/AboutPage';
import { GuidelinesPage } from './pages/GuidelinesPage';
import { GuestDashboardPage } from './pages/GuestDashboardPage';
import { DepartmentAdminPortal } from './pages/DepartmentAdminPortal';
import { GateVerifyPage } from './pages/GateVerifyPage';
import { LockIcon, UserPlusIcon, ShieldIcon } from './components/Icons';
import { FirstLoginPasswordChangeModal } from './components/FirstLoginPasswordChangeModal';
import type { User } from './types';

// Centered Unauthenticated Auth Layout
const AuthLayout: React.FC<{
  activeTab: 'login' | 'register';
  children: React.ReactNode;
}> = ({ activeTab, children }) => {
  const navigate = useNavigate();

  return (
    <div className="auth-viewport">
      {/* Return to Guest Portal link */}
      <div style={{ marginBottom: '1.25rem', textAlign: 'center' }}>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="btn-gateway-secondary"
          style={{
            padding: '7px 16px',
            fontSize: '0.8125rem',
            background: 'var(--surface)',
            borderRadius: 'var(--radius-full)',
          }}
        >
          ← Return to Campus Lodging & Mess Portal
        </button>
      </div>

      {/* Brand Crest */}
      <div
        className="auth-header-brand"
        onClick={() => navigate('/')}
        style={{ cursor: 'pointer' }}
        title="Go to Homepage"
      >
        <div className="auth-brand-chip">🏛️</div>
        <h1 className="auth-brand-title">Campus Lodging & Mess Portal</h1>
        <p className="auth-brand-subtitle">
          Faculty Transit Quarters • Hostel Guest Wings • Campus Mess Facilities
        </p>
      </div>

      {/* Centered Auth Card Container */}
      <div style={{ width: '100%', maxWidth: '460px' }}>
        <div className="auth-nav-tabs">
          <button
            type="button"
            className={`auth-nav-tab ${activeTab === 'login' ? 'active' : ''}`}
            onClick={() => navigate('/login')}
          >
            <LockIcon size={14} />
            <span>Sign In</span>
          </button>
          <button
            type="button"
            className={`auth-nav-tab ${activeTab === 'register' ? 'active' : ''}`}
            onClick={() => navigate('/register')}
          >
            <UserPlusIcon size={14} />
            <span>Create Account</span>
          </button>
        </div>

        {children}

        {/* Security Badge */}
        <div className="auth-footer">
          <ShieldIcon size={12} color="var(--text-dim)" />
          <span>Official University Portal • Faculty, Caretaker & Staff Access</span>
        </div>
      </div>
    </div>
  );
};

import { MainHeader } from './components/MainHeader';

// Unified Portal Layout with Clean Institutional Top Header
const PortalLayout: React.FC<{
  currentUser: User | null;
  onLogout: () => void;
  children: React.ReactNode;
}> = ({ currentUser, onLogout, children }) => {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--canvas)' }}>
      {/* Institutional Top Header */}
      <MainHeader
        currentUser={currentUser}
        onLogout={onLogout}
      />

      {/* Main View Area */}
      <div style={{ flex: 1, minHeight: 'calc(100vh - 60px)', overflowY: 'auto' }}>
        {children}
      </div>
    </div>
  );
};

// Main App Inner Component handling state & routing
const AppRoutes: React.FC = () => {
  const navigate = useNavigate();
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    const savedUser = localStorage.getItem('user');
    if (savedUser) {
      try {
        return JSON.parse(savedUser);
      } catch (e) {
        return null;
      }
    }
    return null;
  });

  const [token, setToken] = useState<string | null>(() => {
    return localStorage.getItem('token');
  });

  const isSuperAdminUser = (user: User | null) =>
    Boolean(user && (user.role === 'superadmin' || user.isSuperAdmin === true));

  const isDeptAdminUser = (user: User | null) =>
    Boolean(user && (user.role === 'dept_admin' || user.isDeptAdmin === true));

  const isStaffUser = (user: User | null) =>
    Boolean(user && user.role === 'staff' && !isDeptAdminUser(user));

  const isGuestUser = (user: User | null) =>
    Boolean(user && (user.role === 'guest' || user.role === 'vip'));

  const getDeptRedirect = (user: User) => {
    const dept = (user.adminDepartment || user.department || '').toLowerCase();
    if (dept.includes('cater') || dept.includes('food')) return '/dept-admin/catering';
    if (dept.includes('transport')) return '/dept-admin/transport';
    return '/dept-admin/accommodation';
  };

  const getDefaultRouteForUser = (user: User) => {
    if (isSuperAdminUser(user)) return '/super-admin';
    if (isDeptAdminUser(user)) return getDeptRedirect(user);
    if (isStaffUser(user)) return '/staff-portal';
    return '/guest-dashboard';
  };

  useEffect(() => {
    const savedToken = localStorage.getItem('token');
    const savedUserStr = localStorage.getItem('user');
    if (!savedToken || !savedUserStr) {
      setCurrentUser(null);
      setToken(null);
      return;
    }

    let cancelled = false;
    fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${savedToken}` },
    })
      .then(async (res) => {
        if (cancelled) return;
        if (res.status === 401 || res.status === 403) {
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          setCurrentUser(null);
          setToken(null);
          return;
        }
        const data = await res.json();
        if (data?.success && data.user) {
          setCurrentUser(data.user);
          localStorage.setItem('user', JSON.stringify(data.user));
        }
      })
      .catch(() => {
        // Keep cached session if network temporarily unavailable
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleLoginSuccess = (user: User, authToken: string) => {
    setCurrentUser(user);
    setToken(authToken);
    localStorage.setItem('token', authToken);
    localStorage.setItem('user', JSON.stringify(user));
    navigate(getDefaultRouteForUser(user));
  };

  const handleRegisterSuccess = (user: User, authToken: string) => {
    setCurrentUser(user);
    setToken(authToken);
    localStorage.setItem('token', authToken);
    localStorage.setItem('user', JSON.stringify(user));
    navigate(getDefaultRouteForUser(user));
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setToken(null);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/');
  };

  const handlePasswordChanged = (updatedUser: User, updatedToken: string) => {
    setCurrentUser(updatedUser);
    setToken(updatedToken);
    localStorage.setItem('user', JSON.stringify(updatedUser));
    localStorage.setItem('token', updatedToken);
  };

  return (
    <>
      {currentUser && currentUser.mustChangePassword && (
        <FirstLoginPasswordChangeModal
          currentUser={currentUser}
          token={token}
          onPasswordChanged={handlePasswordChanged}
          onLogout={handleLogout}
        />
      )}
      <Routes>
        {/* 1. Public Arrival Gateway Homepage (Public & Guest/VIP only) */}
        <Route
          path="/"
          element={
            !currentUser || isGuestUser(currentUser) ? (
              <PortalLayout currentUser={currentUser} onLogout={handleLogout}>
                <HomePage currentUser={currentUser} onLogout={handleLogout} />
              </PortalLayout>
            ) : (
              <Navigate to={getDefaultRouteForUser(currentUser)} replace />
            )
          }
        />

        <Route
          path="/about"
          element={
            !currentUser || isGuestUser(currentUser) ? (
              <PortalLayout currentUser={currentUser} onLogout={handleLogout}>
                <AboutPage />
              </PortalLayout>
            ) : (
              <Navigate to={getDefaultRouteForUser(currentUser)} replace />
            )
          }
        />

        <Route
          path="/guidelines"
          element={
            !currentUser || isGuestUser(currentUser) ? (
              <PortalLayout currentUser={currentUser} onLogout={handleLogout}>
                <GuidelinesPage />
              </PortalLayout>
            ) : (
              <Navigate to={getDefaultRouteForUser(currentUser)} replace />
            )
          }
        />

        <Route
          path="/track"
          element={
            !currentUser || isGuestUser(currentUser) ? (
              <PortalLayout currentUser={currentUser} onLogout={handleLogout}>
                <HomePage currentUser={currentUser} onLogout={handleLogout} view="tracking" />
              </PortalLayout>
            ) : (
              <Navigate to={getDefaultRouteForUser(currentUser)} replace />
            )
          }
        />

        {/* Gate QR Code Verification (accessible to security camera scans & logged-in staff/admins) */}
        <Route
          path="/gate-verify"
          element={
            <PortalLayout currentUser={currentUser} onLogout={handleLogout}>
              <GateVerifyPage currentUser={currentUser} token={token} />
            </PortalLayout>
          }
        />

        {/* 2. Guest Dashboard (Strictly Guest/VIP only) */}
        <Route
          path="/guest-dashboard"
          element={
            !currentUser ? (
              <Navigate to="/login" replace />
            ) : isGuestUser(currentUser) ? (
              <PortalLayout currentUser={currentUser} onLogout={handleLogout}>
                <GuestDashboardPage
                  currentUser={currentUser}
                  token={token}
                  onLogout={handleLogout}
                />
              </PortalLayout>
            ) : (
              <Navigate to={getDefaultRouteForUser(currentUser)} replace />
            )
          }
        />

        {/* 3. Login Route */}
        <Route
          path="/login"
          element={
            currentUser ? (
              <Navigate to={getDefaultRouteForUser(currentUser)} replace />
            ) : (
              <AuthLayout activeTab="login">
                <LoginPage
                  onLoginSuccess={handleLoginSuccess}
                  onNavigateToRegister={() => navigate('/register')}
                />
              </AuthLayout>
            )
          }
        />

        {/* 4. Register Route */}
        <Route
          path="/register"
          element={
            currentUser ? (
              <Navigate to={getDefaultRouteForUser(currentUser)} replace />
            ) : (
              <AuthLayout activeTab="register">
                <RegisterPage
                  onRegisterSuccess={handleRegisterSuccess}
                  onNavigateToLogin={() => navigate('/login')}
                />
              </AuthLayout>
            )
          }
        />

        {/* 4b. Unpromoted Standard Staff Portal (Cannot access Dept Admin allotment desks) */}
        <Route
          path="/staff-portal"
          element={
            !currentUser ? (
              <Navigate to="/login" replace />
            ) : isStaffUser(currentUser) ? (
              <PortalLayout currentUser={currentUser} onLogout={handleLogout}>
                <div className="canvas-wrapper" style={{ padding: '2.5rem 1rem' }}>
                  <div className="auth-container-card" style={{ maxWidth: '540px', margin: '0 auto', textAlign: 'center' }}>
                    <div style={{ fontSize: '2rem', marginBottom: '0.75rem' }}>🛡️</div>
                    <h1 className="headline-sm" style={{ marginBottom: '8px' }}>
                      University Staff Account Active
                    </h1>
                    <p className="body-sm" style={{ color: 'var(--text-muted)', marginBottom: '1.25rem', lineHeight: 1.6 }}>
                      Signed in as <strong>{currentUser.name}</strong> ({currentUser.email}).
                      Your account currently holds standard staff status. Department Administrator clearance
                      from the Dean&apos;s Office / Super Admin is required to view or allot Accommodation, Mess,
                      or Shuttle requests.
                    </p>
                    <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', flexWrap: 'wrap' }}>
                      <button type="button" className="btn btn-sm btn-primary" onClick={handleLogout}>
                        Sign Out
                      </button>
                    </div>
                  </div>
                </div>
              </PortalLayout>
            ) : (
              <Navigate to={getDefaultRouteForUser(currentUser)} replace />
            )
          }
        />

        {/* 5. Dedicated Department Admin Portals (Strictly Dept Admin only - Role is Role) */}
        <Route
          path="/dept-admin/:dept"
          element={
            !currentUser ? (
              <Navigate to="/login" replace />
            ) : isDeptAdminUser(currentUser) ? (
              <PortalLayout currentUser={currentUser} onLogout={handleLogout}>
                <DepartmentAdminPortal
                  currentUser={currentUser}
                  token={token}
                  onLogout={handleLogout}
                />
              </PortalLayout>
            ) : (
              <Navigate to={getDefaultRouteForUser(currentUser)} replace />
            )
          }
        />
        <Route
          path="/dept-admin"
          element={
            !currentUser ? (
              <Navigate to="/login" replace />
            ) : isDeptAdminUser(currentUser) ? (
              <Navigate to={getDeptRedirect(currentUser)} replace />
            ) : (
              <Navigate to={getDefaultRouteForUser(currentUser)} replace />
            )
          }
        />

        {/* 6. Super Admin Route (Strictly Super Admin only) */}
        <Route
          path="/super-admin/*"
          element={
            !currentUser ? (
              <Navigate to="/login" replace />
            ) : isSuperAdminUser(currentUser) ? (
              <PortalLayout currentUser={currentUser} onLogout={handleLogout}>
                <SuperAdminPage
                  currentUser={currentUser}
                  token={token}
                  onNavigateToLogin={handleLogout}
                  onLogout={handleLogout}
                />
              </PortalLayout>
            ) : (
              <Navigate to={getDefaultRouteForUser(currentUser)} replace />
            )
          }
        />

        {/* 7. Aliases and Default Fallback */}
        <Route path="/admin" element={<Navigate to="/super-admin" replace />} />
        <Route
          path="*"
          element={<Navigate to={currentUser ? getDefaultRouteForUser(currentUser) : '/'} replace />}
        />
      </Routes>
    </>
  );
};

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
};

export default App;
