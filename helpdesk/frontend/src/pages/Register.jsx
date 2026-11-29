import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import api, { errorMessage } from '../api/client.js';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'user' });
  const [adminAvailable, setAdminAvailable] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  // Only offer the "Admin" option while no admin account exists yet.
  useEffect(() => {
    api
      .get('/auth/admin-available')
      .then((res) => setAdminAvailable(res.data.data.available))
      .catch(() => setAdminAvailable(false));
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await register(form.name, form.email, form.password, adminAvailable ? form.role : 'user');
      navigate('/', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <form className="card auth-card form" onSubmit={submit}>
        <h2>Create account</h2>
        {error && <div className="alert alert-error">{error}</div>}
        <label>
          Name
          <input value={form.name} onChange={set('name')} minLength={2} maxLength={80} required />
        </label>
        <label>
          Email
          <input type="email" value={form.email} onChange={set('email')} autoComplete="email" required />
        </label>
        <label>
          Password
          <input type="password" value={form.password} onChange={set('password')} minLength={8} maxLength={72} autoComplete="new-password" required />
          <small className="muted">At least 8 characters, including a letter and a number.</small>
        </label>
        {adminAvailable && (
          <label>
            Account type
            <select value={form.role} onChange={set('role')}>
              <option value="user">User - raise and track tickets</option>
              <option value="admin">Admin - manage all tickets</option>
            </select>
            <small className="muted">Only one admin account can exist, so this option disappears once it is taken.</small>
          </label>
        )}
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Creating...' : 'Create account'}</button>
        <p className="muted center">
          Already registered? <Link to="/login">Sign in</Link>
        </p>
      </form>
    </div>
  );
}