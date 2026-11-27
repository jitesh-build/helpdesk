import { useNavigate } from 'react-router-dom';
import api from '../api/client.js';
import TicketForm from '../components/TicketForm.jsx';

export default function NewTicket() {
  const navigate = useNavigate();

  const create = async (payload) => {
    const res = await api.post('/tickets', payload);
    navigate(`/tickets/${res.data.data._id}`);
  };

  return (
    <div className="narrow">
      <h2>Create a support ticket</h2>
      <div className="card">
        <TicketForm submitLabel="Submit ticket" onSubmit={create} onCancel={() => navigate('/tickets')} />
      </div>
    </div>
  );
}
