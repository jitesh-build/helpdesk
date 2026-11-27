import { useState } from 'react';
import api, { errorMessage } from '../api/client.js';
import { formatDate } from '../constants.js';

export default function Comments({ ticketId, comments, canComment, onAdded }) {
  const [body, setBody] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setSending(true);
    try {
      await api.post(`/tickets/${ticketId}/comments`, { body });
      setBody('');
      await onAdded();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="card">
      <h3>Comments ({comments.length})</h3>
      {comments.length === 0 && <p className="muted">No comments yet.</p>}
      <ul className="comments">
        {comments.map((c) => (
          <li key={c._id} className={c.authorRole === 'admin' ? 'staff' : ''}>
            <div className="comment-head">
              <strong>{c.author?.name || 'Deleted user'}</strong>
              {c.authorRole === 'admin' && <span className="pill role-admin">Support</span>}
              <small className="muted">{formatDate(c.createdAt)}</small>
            </div>
            <p className="prewrap">{c.body}</p>
          </li>
        ))}
      </ul>

      {canComment ? (
        <form onSubmit={submit} className="form">
          {error && <div className="alert alert-error">{error}</div>}
          <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={3} maxLength={2000} required placeholder="Write a comment..." />
          <div className="actions">
            <button className="btn btn-primary" disabled={sending || !body.trim()}>
              {sending ? 'Posting...' : 'Post comment'}
            </button>
          </div>
        </form>
      ) : (
        <p className="muted">This ticket is closed and no longer accepts comments.</p>
      )}
    </section>
  );
}
