import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { CATEGORIES, PRIORITIES, STATUSES, categoryLabel, formatDate } from '../constants.js';
import { PriorityBadge, StatusBadge } from '../components/Badges.jsx';

function BarList({ title, rows, total }) {
  return (
    <div className="card">
      <h3>{title}</h3>
      {rows.map((r) => (
        <div key={r.value} className="bar-row">
          <span className="bar-label">{r.label}</span>
          <div className="bar-track">
            <div className="bar-fill" style={{ width: total ? `${(r.count / total) * 100}%` : 0 }} />
          </div>
          <span className="bar-count">{r.count}</span>
        </div>
      ))}
    </div>
  );
}

export default function Dashboard() {
  const { user, isAdmin } = useAuth();
  const [stats, setStats] = useState(null);
  const [recent, setRecent] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.get('/stats'), api.get('/tickets', { params: { limit: 5 } })])
      .then(([s, t]) => {
        setStats(s.data.data);
        setRecent(t.data.data);
      })
      .catch((err) => setError(errorMessage(err)));
  }, []);

  if (error) return <div className="alert alert-error">{error}</div>;
  if (!stats) return <p className="muted">Loading dashboard...</p>;

  const rows = (list, map) => list.map((i) => ({ ...i, count: map[i.value] || 0 }));

  return (
    <>
      <div className="page-head">
        <div>
          <h2>Hello, {user.name}</h2>
          <p className="muted">{isAdmin ? 'Overview of all support tickets' : 'Overview of your support tickets'}</p>
        </div>
        {!isAdmin && <Link className="btn btn-primary" to="/tickets/new">New ticket</Link>}
      </div>

      <div className="stat-grid">
        <div className="stat"><span>Total tickets</span><strong>{stats.total}</strong></div>
        <div className="stat"><span>Open</span><strong>{stats.byStatus.open}</strong></div>
        <div className="stat"><span>In progress</span><strong>{stats.byStatus.in_progress}</strong></div>
        <div className="stat"><span>Resolved</span><strong>{stats.byStatus.resolved}</strong></div>
        <div className="stat"><span>Created (7 days)</span><strong>{stats.createdLast7Days}</strong></div>
        {isAdmin && <div className="stat"><span>Unassigned</span><strong>{stats.unassigned}</strong></div>}
        <div className="stat">
          <span>Avg resolution</span>
          <strong>{stats.avgResolutionHours === null ? '-' : `${stats.avgResolutionHours} h`}</strong>
        </div>
      </div>

      <div className="grid-3">
        <BarList title="By status" rows={rows(STATUSES, stats.byStatus)} total={stats.total} />
        <BarList title="By priority" rows={rows(PRIORITIES, stats.byPriority)} total={stats.total} />
        <BarList title="By category" rows={rows(CATEGORIES, stats.byCategory)} total={stats.total} />
      </div>

      <div className="card">
        <div className="page-head">
          <h3>Recent tickets</h3>
          <Link to="/tickets">View all</Link>
        </div>
        {recent.length === 0 ? (
          <p className="muted">No tickets yet.</p>
        ) : (
          <table className="table">
            <thead>
              <tr><th>Title</th><th>Category</th><th>Priority</th><th>Status</th><th>Created</th></tr>
            </thead>
            <tbody>
              {recent.map((t) => (
                <tr key={t._id}>
                  <td><Link to={`/tickets/${t._id}`}>{t.title}</Link></td>
                  <td>{categoryLabel(t.category)}</td>
                  <td><PriorityBadge value={t.priority} /></td>
                  <td><StatusBadge value={t.status} /></td>
                  <td>{formatDate(t.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
