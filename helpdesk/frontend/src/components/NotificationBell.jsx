import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/client.js';
import { formatDate } from '../constants.js';

const POLL_MS = 30000;

export default function NotificationBell() {
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();

  const load = useCallback(async () => {
    try {
      const res = await api.get('/notifications', { params: { limit: 10 } });
      setItems(res.data.data);
      setUnread(res.data.meta.unreadCount);
    } catch {
      /* polling errors are not worth interrupting the user */
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, POLL_MS);
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const openNotification = async (n) => {
    setOpen(false);
    if (!n.read) await api.patch(`/notifications/${n._id}/read`).catch(() => {});
    load();
    navigate(`/tickets/${n.ticket}`);
  };

  const markAll = async () => {
    await api.patch('/notifications/read-all').catch(() => {});
    load();
  };

  return (
    <div className="bell" ref={ref}>
      <button className="btn btn-ghost bell-btn" onClick={() => { setOpen((o) => !o); load(); }} aria-label="Notifications">
        Notifications
        {unread > 0 && <span className="badge">{unread > 99 ? '99+' : unread}</span>}
      </button>
      {open && (
        <div className="dropdown">
          <div className="dropdown-head">
            <strong>Notifications</strong>
            {unread > 0 && <button className="link" onClick={markAll}>Mark all read</button>}
          </div>
          {items.length === 0 && <p className="muted pad">You're all caught up.</p>}
          {items.map((n) => (
            <button key={n._id} className={`notif ${n.read ? '' : 'unread'}`} onClick={() => openNotification(n)}>
              <span>{n.message}</span>
              <small className="muted">{formatDate(n.createdAt)}</small>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
