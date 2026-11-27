import { formatDate } from '../constants.js';

export default function ActivityTimeline({ items }) {
  return (
    <section className="card">
      <h3>Activity</h3>
      {items.length === 0 && <p className="muted">No activity yet.</p>}
      <ol className="timeline">
        {items.map((a) => (
          <li key={a._id}>
            <span className="dot" />
            <div>
              <div>{a.message}</div>
              <small className="muted">{formatDate(a.createdAt)}</small>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
