import { CalendarDays } from 'lucide-react';
import { useAuth } from '@/context/useAuth';

export function GoogleCalendarConnectionControl() {
  const { googleCalendar: connection } = useAuth();
  const connected = connection.state === 'connected';
  const waiting = connection.state === 'checking' || connection.connecting;
  return (
    <div className="calendar-google-controls">
      {connected
        ? <p role="status">Google Calendar conectado.</p>
        : <>
          {connection.state === 'local' && <p>Inicia sesión con Google para vincular tu calendario.</p>}
          {connection.state === 'expired' && connection.previouslyConnected && <p>El acceso a Google Calendar venció. Reconecta tu calendario.</p>}
          <button type="button" className="ghost-button" disabled={waiting || connection.state === 'local'}
            onClick={() => void connection.connect()}>
            {waiting ? 'Verificando conexión…' : connection.previouslyConnected ? 'Reconectar Google Calendar' : 'Conectar Google Calendar'}
          </button>
        </>}
      {connection.error && <p role="alert">{connection.error}</p>}
    </div>
  );
}

export function GoogleCalendarSettings() {
  return (
    <section className="settings-card" aria-label="Google Calendar">
      <div className="settings-card-heading"><div className="settings-heading-icon"><CalendarDays size={17} /></div>
        <div><h3>Google Calendar</h3><p>Exporta las actividades que elijas al calendario principal de tu cuenta.</p></div>
      </div>
      <GoogleCalendarConnectionControl />
    </section>
  );
}
