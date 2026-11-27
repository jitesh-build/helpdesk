import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api, { errorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { CATEGORIES, PRIORITIES, STATUSES, categoryLabel, formatDate } from '../constants.js';
import { PriorityBadge, StatusBadge } from '../components/Badges.jsx';
import Pagination from '../components/Pagination.jsx';

export default function Tickets() {
  const { isAdmin } = useAuth();
  // Filters live in the URL so the view is shareable and survives refresh / back button.
  const [params, setParams] = useSearchParams();
  const [searchText, setSearchText] = useState(params.get('search') || '');
  const [tickets, setTickets] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const filters = {
    page: params.get('page') || '1',
    status: params.get('status') || '',
    priority: params.get('priority') || '',
    category: params.get('category') || '',
    search: params.get('search') || '',
    sort: params.get('sort') || 'createdAt',
    order: params.get('order') || 'desc',
    assignedTo: params.get('assignedTo') || '',
  };

  const update = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!('page' in changes)) next.delete('page'); // reset to page 1 when filters change
    setParams(next);
  };

  // Debounce the search box
  useEffect(() => {
    const t = setTimeout(() => {
      if (searchText !== filters.search) update({ search: searchText });
    }, 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchText]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const query = Object.fromEntries(Object.entries(filters).filter(([, v]) => v));
    api
      .get('/tickets', { params: { ...query, limit: 10 } })
      .then((res) => {
        if (cancelled) return;
        setTickets(res.data.data);
        setMeta(res.data.meta);
        setError('');
      })
      .catch((err) => !cancelled && setError(errorMessage(err)))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const select = (field, options, placeholder) => (
    <select value={filters[field]} onChange={(e) => update({ [field]: e.target.value })}>
      <option value="">{placeholder}</option>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );

  return (
    <>
      <div className="page-head">
        <h2>{isAdmin ? 'All tickets' : 'My tickets'}</h2>
        {!isAdmin && <Link className="btn btn-primary" to="/tickets/new">New ticket</Link>}
      </div>

      <div className="card filters">
        <input
          type="search"
          placeholder="Search title or description..."
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
        />
        {select('status', STATUSES, 'All statuses')}
        {select('priority', PRIORITIES, 'All priorities')}
        {select('category', CATEGORIES, 'All categories')}
        {isAdmin && (
          <select value={filters.assignedTo} onChange={(e) => update({ assignedTo: e.target.value })}>
            <option value="">Any assignee</option>
            <option value="unassigned">Unassigned</option>
          </select>
        )}
        <select
          value={`${filters.sort}:${filters.order}`}
          onChange={(e) => {
            const [sort, order] = e.target.value.split(':');
            update({ sort: sort === 'createdAt' && order === 'desc' ? '' : sort, order: sort === 'createdAt' && order === 'desc' ? '' : order });
          }}
        >
          <option value="createdAt:desc">Newest first</option>
          <option value="createdAt:asc">Oldest first</option>
          <option value="priority:desc">Priority: high to low</option>
          <option value="priority:asc">Priority: low to high</option>
          <option value="updatedAt:desc">Recently updated</option>
        </select>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        {loading ? (
          <p className="muted">Loading tickets...</p>
        ) : tickets.length === 0 ? (
          <p className="muted">No tickets match your filters.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Title</th>
                  {isAdmin && <th>Requester</th>}
                  <th>Category</th>
                  <th>Priority</th>
                  <th>Status</th>
                  {isAdmin && <th>Assignee</th>}
                  <th>Created</th>
                </tr>
              </thead>
              <tbody>
                {tickets.map((t) => (
                  <tr key={t._id}>
                    <td><Link to={`/tickets/${t._id}`}>{t.title}</Link></td>
                    {isAdmin && <td>{t.createdBy?.name || '-'}</td>}
                    <td>{categoryLabel(t.category)}</td>
                    <td><PriorityBadge value={t.priority} /></td>
                    <td><StatusBadge value={t.status} /></td>
                    {isAdmin && <td>{t.assignedTo?.name || <span className="muted">Unassigned</span>}</td>}
                    <td>{formatDate(t.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination meta={meta} onChange={(page) => update({ page: String(page) })} />
      </div>
    </>
  );
}
