import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { errorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { PRIORITIES, STATUSES, categoryLabel, formatDate } from '../constants.js';
import { PriorityBadge, StatusBadge } from '../components/Badges.jsx';
import TicketForm from '../components/TicketForm.jsx';
import Comments from '../components/Comments.jsx';
import ActivityTimeline from '../components/ActivityTimeline.jsx';

export default function TicketDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAdmin } = useAuth();

  const [ticket, setTicket] = useState(null);
  const [comments, setComments] = useState([]);
  const [activity, setActivity] = useState([]);
  const [admins, setAdmins] = useState([]);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [notFound, setNotFound] = useState(false);

  const load = useCallback(async () => {
    try {
      const [t, c, a] = await Promise.all([
        api.get(`/tickets/${id}`),
        api.get(`/tickets/${id}/comments`),
        api.get(`/tickets/${id}/activity`, { params: { limit: 50 } }),
      ]);
      setTicket(t.data.data);
      setComments(c.data.data);
      setActivity(a.data.data);
    } catch (err) {
      if (err.response?.status === 404) setNotFound(true);
      else setError(errorMessage(err));
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  // Admins need the list of admins for the "assign to" dropdown
  useEffect(() => {
    if (!isAdmin) return;
    api
      .get('/admin/users', { params: { role: 'admin', limit: 100 } })
      .then((res) => setAdmins(res.data.data))
      .catch(() => {});
  }, [isAdmin]);

  const adminUpdate = async (changes) => {
    setError('');
    setNotice('');
    try {
      await api.patch(`/tickets/${id}`, changes);
      setNotice('Ticket updated');
      await load();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const saveEdit = async (payload) => {
    await api.patch(`/tickets/${id}`, payload);
    setEditing(false);
    await load();
  };

  const remove = async () => {
    if (!window.confirm('Delete this ticket and all its comments? This cannot be undone.')) return;
    try {
      await api.delete(`/tickets/${id}`);
      navigate('/tickets');
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  if (notFound) {
    return (
      <div className="card">
        <h3>Ticket not found</h3>
        <p className="muted">It may have been deleted, or you do not have access to it.</p>
        <Link to="/tickets">Back to tickets</Link>
      </div>
    );
  }
  if (!ticket) return error ? <div className="alert alert-error">{error}</div> : <p className="muted">Loading ticket...</p>;

  const canEditOrDelete = isAdmin ? true : ticket.status === 'open';

  return (
    <>
      <p><Link to="/tickets">&larr; Back to tickets</Link></p>
      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-ok">{notice}</div>}

      <div className="detail-grid">
        <div>
          <section className="card">
            {editing ? (
              <>
                <h3>Edit ticket</h3>
                <TicketForm initial={ticket} showPriority={false} submitLabel="Save changes" onSubmit={saveEdit} onCancel={() => setEditing(false)} />
              </>
            ) : (
              <>
                <div className="page-head">
                  <h2>{ticket.title}</h2>
                  <div className="actions">
                    {!isAdmin && ticket.status === 'open' && (
                      <button className="btn btn-ghost" onClick={() => setEditing(true)}>Edit</button>
                    )}
                    {canEditOrDelete && <button className="btn btn-danger" onClick={remove}>Delete</button>}
                  </div>
                </div>
                <p className="prewrap">{ticket.description}</p>
                {!isAdmin && ticket.status !== 'open' && (
                  <p className="muted">This ticket is being handled by support, so it can no longer be edited or deleted. Add a comment to follow up.</p>
                )}
              </>
            )}
          </section>

          <Comments ticketId={id} comments={comments} canComment={ticket.status !== 'closed'} onAdded={load} />
        </div>

        <aside>
          <section className="card">
            <h3>Details</h3>
            <dl className="meta">
              <dt>Status</dt>
              <dd>
                {isAdmin ? (
                  <select value={ticket.status} onChange={(e) => adminUpdate({ status: e.target.value })}>
                    {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                  </select>
                ) : (
                  <StatusBadge value={ticket.status} />
                )}
              </dd>
              <dt>Priority</dt>
              <dd>
                {isAdmin ? (
                  <select value={ticket.priority} onChange={(e) => adminUpdate({ priority: e.target.value })}>
                    {PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                  </select>
                ) : (
                  <PriorityBadge value={ticket.priority} />
                )}
              </dd>
              <dt>Category</dt>
              <dd>{categoryLabel(ticket.category)}</dd>
              <dt>Requester</dt>
              <dd>{ticket.createdBy?.name} {isAdmin && <small className="muted">({ticket.createdBy?.email})</small>}</dd>
              <dt>Assigned to</dt>
              <dd>
                {isAdmin ? (
                  <select
                    value={ticket.assignedTo?._id || ''}
                    onChange={(e) => adminUpdate({ assignedTo: e.target.value || null })}
                  >
                    <option value="">Unassigned</option>
                    {admins.map((a) => <option key={a._id} value={a._id}>{a.name}</option>)}
                  </select>
                ) : (
                  ticket.assignedTo?.name || <span className="muted">Not assigned yet</span>
                )}
              </dd>
              <dt>Created</dt>
              <dd>{formatDate(ticket.createdAt)}</dd>
              <dt>Last updated</dt>
              <dd>{formatDate(ticket.updatedAt)}</dd>
              {ticket.resolvedAt && (<><dt>Resolved</dt><dd>{formatDate(ticket.resolvedAt)}</dd></>)}
            </dl>
          </section>

          <ActivityTimeline items={activity} />
        </aside>
      </div>
    </>
  );
}
