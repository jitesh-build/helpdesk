import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import NotificationBell from './NotificationBell.jsx';

export default function Layout() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-inner">
          <span className="brand">Helpdesk</span>
          <nav className="nav">
            <NavLink to="/" end>Dashboard</NavLink>
            <NavLink to="/tickets" end>{isAdmin ? 'All tickets' : 'My tickets'}</NavLink>
            {!isAdmin && <NavLink to="/tickets/new">New ticket</NavLink>}
          </nav>
          <div className="topbar-right">
            <NotificationBell />
            <div className="who">
              <span>{user.name}</span>
              <span className={`pill role-${user.role}`}>{user.role}</span>
            </div>
            <button className="btn btn-ghost" onClick={handleLogout}>Sign out</button>
          </div>
        </div>
      </header>
      <main className="container">
        <Outlet />
      </main>
    </div>
  );
}
