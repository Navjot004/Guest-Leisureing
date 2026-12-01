import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { User } from '../types';
import {
  LockIcon,
  SearchIcon,
} from './Icons';

interface MainHeaderProps {
  currentUser: User | null;
  onLogout: () => void;
}

export const MainHeader: React.FC<MainHeaderProps> = ({
  currentUser,
  onLogout,
}) => {
  const navigate = useNavigate();
  const location = useLocation();

  const isSuperAdmin =
    currentUser?.role === 'superadmin' || currentUser?.isSuperAdmin === true;
  const isDeptAdmin =
    currentUser?.role === 'dept_admin' || currentUser?.isDeptAdmin === true;
  const isStaff = currentUser?.role === 'staff' && !isDeptAdmin;

  const getDeptDeskPath = () => {
    const dept = (currentUser?.adminDepartment || currentUser?.department || '').toLowerCase();
    if (dept.includes('cater') || dept.includes('food')) return '/dept-admin/catering';
    if (dept.includes('transport')) return '/dept-admin/transport';
    return '/dept-admin/accommodation';
  };

  const homePath = currentUser
    ? isSuperAdmin
      ? '/super-admin'
      : isDeptAdmin
      ? getDeptDeskPath()
      : isStaff
      ? '/staff-portal'
      : '/'
    : '/';

  return (
    <header className={`portal-topbar ${location.pathname === '/' ? 'portal-topbar-public' : ''}`}>
      {/* Left: Brand Crest & Institutional Identity */}
      <div className="portal-topbar-left">
        <a
          href={homePath}
          className="portal-brand-link"
          onClick={(e) => {
            e.preventDefault();
            navigate(homePath);
          }}
        >
          <div className="portal-brand-crest">🏛️</div>
          <div className="portal-brand-text">
            <span className="portal-brand-name">CT University • Campus Visitor &amp; Entry Portal</span>
            <span className="portal-brand-sub">Campus Administration &amp; Hospitality Services</span>
          </div>
        </a>
      </div>

      {/* Middle: Role-aware Navigation for Logged-In Users; Public Links for Visitors */}
      <nav className="portal-header-nav">
        {currentUser ? (
          isSuperAdmin ? (
            <button
              type="button"
              className={`portal-nav-pill ${location.pathname.startsWith('/super-admin') ? 'active' : ''}`}
              onClick={() => navigate('/super-admin')}
            >
              <span>Super Admin Hub</span>
            </button>
          ) : isDeptAdmin ? (
            <button
              type="button"
              className={`portal-nav-pill ${location.pathname.startsWith('/dept-admin') ? 'active' : ''}`}
              onClick={() => navigate(getDeptDeskPath())}
            >
              <span>My Department Desk</span>
            </button>
          ) : isStaff ? (
            <button
              type="button"
              className={`portal-nav-pill ${location.pathname === '/staff-portal' ? 'active' : ''}`}
              onClick={() => navigate('/staff-portal')}
            >
              <span>Staff Portal</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                className={`portal-nav-pill ${location.pathname === '/guest-dashboard' ? 'active' : ''}`}
                onClick={() => navigate('/guest-dashboard')}
              >
                <span>My Dashboard</span>
              </button>
              <button
                type="button"
                className={`portal-nav-pill ${location.pathname === '/' ? 'active' : ''}`}
                onClick={() => navigate('/')}
              >
                <span>New Visit Request</span>
              </button>
              <button
                type="button"
                className={`portal-nav-pill ${location.pathname === '/track' ? 'active' : ''}`}
                onClick={() => navigate('/track')}
              >
                <SearchIcon size={14} />
                <span>Track Pass</span>
              </button>
              <button
                type="button"
                className={`portal-nav-pill ${location.pathname === '/about' ? 'active' : ''}`}
                onClick={() => navigate('/about')}
              >
                <span>About</span>
              </button>
              <button
                type="button"
                className={`portal-nav-pill ${location.pathname === '/guidelines' ? 'active' : ''}`}
                onClick={() => navigate('/guidelines')}
              >
                <span>Guidelines</span>
              </button>
            </>
          )
        ) : (
          <>
            <button
              type="button"
              className={`portal-nav-pill ${location.pathname === '/' ? 'active' : ''}`}
              onClick={() => navigate('/')}
            >
              <span>Visit Request</span>
            </button>

            <button
              type="button"
              className={`portal-nav-pill ${location.pathname === '/about' ? 'active' : ''}`}
              onClick={() => navigate('/about')}
            >
              <span>About</span>
            </button>

            <button
              type="button"
              className={`portal-nav-pill ${location.pathname === '/track' ? 'active' : ''}`}
              onClick={() => navigate('/track')}
            >
              <SearchIcon size={14} />
              <span>Track Application</span>
            </button>

            <button
              type="button"
              className={`portal-nav-pill ${location.pathname === '/guidelines' ? 'active' : ''}`}
              onClick={() => navigate('/guidelines')}
            >
              <span>🕒 Visitor Guidelines</span>
            </button>
          </>
        )}
      </nav>

      {/* Right: User Status & Sign Out */}
      <div className="portal-topbar-right">
        {currentUser ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div className="portal-user-meta" style={{ textAlign: 'right' }}>
              <div className="portal-user-name">
                {currentUser.name}
              </div>
              <div className="portal-user-role">
                {currentUser.role === 'superadmin'
                  ? 'Super Administrator'
                  : currentUser.role === 'dept_admin' || currentUser.isDeptAdmin
                  ? `${currentUser.adminDepartment || currentUser.department || 'Department'} Admin`
                  : currentUser.role === 'vip'
                  ? 'VIP Guest Account'
                  : currentUser.role === 'guest'
                  ? 'Guest Account'
                  : 'Staff Account'}
              </div>
            </div>

            <button
              type="button"
              className="btn btn-sm btn-secondary"
              onClick={onLogout}
              style={{ fontSize: '0.75rem', padding: '6px 12px' }}
            >
              Sign Out
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={() => navigate('/login')}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.8125rem' }}
          >
            <LockIcon size={13} />
            <span>Faculty & Staff Login</span>
          </button>
        )}
      </div>
    </header>
  );
};
