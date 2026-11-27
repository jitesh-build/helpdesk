import { useState } from 'react';
import { CATEGORIES, PRIORITIES } from '../constants.js';
import { errorMessage } from '../api/client.js';

/**
 * Used for both creating and editing a ticket.
 * `showPriority` is false when editing (only admins may change priority afterwards).
 */
export default function TicketForm({ initial, showPriority = true, submitLabel, onSubmit, onCancel }) {
  const [form, setForm] = useState({
    title: initial?.title || '',
    description: initial?.description || '',
    category: initial?.category || 'general',
    priority: initial?.priority || 'medium',
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = { title: form.title, description: form.description, category: form.category };
      if (showPriority) payload.priority = form.priority;
      await onSubmit(payload);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="form">
      {error && <div className="alert alert-error">{error}</div>}

      <label>
        Title
        <input value={form.title} onChange={set('title')} minLength={3} maxLength={150} required placeholder="Short summary of the problem" />
      </label>

      <label>
        Description
        <textarea value={form.description} onChange={set('description')} minLength={10} maxLength={5000} rows={6} required placeholder="Describe what happened, what you expected, and any steps to reproduce" />
      </label>

      <div className="row">
        <label>
          Category
          <select value={form.category} onChange={set('category')}>
            {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </label>
        {showPriority && (
          <label>
            Priority
            <select value={form.priority} onChange={set('priority')}>
              {PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
          </label>
        )}
      </div>

      <div className="actions">
        <button className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : submitLabel}</button>
        {onCancel && <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}
