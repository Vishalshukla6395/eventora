import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { LockKeyhole, Ticket } from 'lucide-react';
import { availability } from '@eventora/shared';
import { useAuth } from '../../hooks/use-auth';
import { api, jsonBody } from '../../lib/api';
import { Button } from '../../components/ui/button';
import { ErrorState, Skeleton } from '../../components/common/feedback';
import { LandingRenderer } from './landing-renderer';
import { DynamicForm } from '../form-builder/dynamic-form';
import { Brand } from '../../layouts/workspace';
export default function PublicEventPage({ preview = false }) {
  const { slug, eventId } = useParams();
  const { organization, loading } = useAuth();
  const query = useQuery({
    queryKey: [preview ? 'event' : 'public-event', preview ? eventId : slug],
    queryFn: ({ signal }) =>
      api(preview ? `/events/${eventId}` : `/public/events/${slug}`, { signal }),
    enabled: !preview || !!organization,
    refetchInterval: preview ? false : 30000,
  });
  useEffect(() => {
    if (!query.data) return;
    const title = document.title;
    document.title = `${query.data.event.name} — Eventora`;
    const meta = document.querySelector('meta[name="description"]');
    const old = meta?.getAttribute('content');
    meta?.setAttribute('content', query.data.event.description.slice(0, 160));
    return () => {
      document.title = title;
      if (old) meta?.setAttribute('content', old);
    };
  }, [query.data]);
  if (preview && !loading && !organization) return <Navigate to="/login" replace />;
  if (query.isPending || (preview && loading))
    return (
      <main className="public-loading">
        <Brand />
        <Skeleton rows={7} />
      </main>
    );
  if (query.isError)
    return (
      <main className="public-error">
        <Brand />
        <ErrorState error={query.error} retry={() => void query.refetch()} />
        <Button variant="outline" asChild>
          <Link to="/">Return to Eventora</Link>
        </Button>
      </main>
    );
  const { event, tickets } = query.data;
  return (
    <>
      {preview && (
        <div className="preview-banner">
          <span>
            <LockKeyhole size={16} />
            Private preview · saved changes only
          </span>
          <Button size="sm" variant="outline" asChild>
            <Link to={`/app/events/${event._id}/landing`}>Back to editor</Link>
          </Button>
        </div>
      )}
      <LandingRenderer
        event={event}
        tickets={tickets}
        registration={<RegistrationSection event={event} tickets={tickets} preview={preview} />}
      />
    </>
  );
}
function RegistrationSection({ event, tickets, preview }) {
  const [selected, setSelected] = useState(
      () => tickets.find((t) => t.registered < t.capacity)?._id || '',
    ),
    [error, setError] = useState(''),
    [pending, setPending] = useState(false);
  const key = useRef(crypto.randomUUID());
  const navigate = useNavigate();
  const client = useQueryClient();
  const closed = preview
    ? null
    : availability(event) ||
      (tickets.length && !tickets.some((t) => t.registered < t.capacity)
        ? 'All ticket categories are sold out'
        : null);
  async function submit(answers) {
    if (preview)
      return setError('This is a private preview. Publish the event to accept registrations.');
    if (!selected) return setError('Choose a ticket category to continue.');
    if (pending) return;
    setPending(true);
    setError('');
    try {
      const result = await api(`/public/events/${event.slug}/registrations`, {
        method: 'POST',
        body: jsonBody({ answers, ticketId: selected, idempotencyKey: key.current }),
      });
      navigate(`/ticket/${result.qrToken}`, { replace: true });
    } catch (e) {
      setError(e.message);
      void client.invalidateQueries({ queryKey: ['public-event', event.slug] });
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <h3>{closed || 'Reserve your place'}</h3>
      {closed ? (
        <div className="registration-closed">
          <Ticket size={30} />
          <p>
            {event.status === 'cancelled'
              ? 'The organizer has cancelled this event. Please contact them for details.'
              : 'Thanks for your interest. New registrations are currently unavailable.'}
          </p>
          {event.contactEmail && <a href={`mailto:${event.contactEmail}`}>Contact the organizer</a>}
        </div>
      ) : (
        <>
          <p className="muted">Pick your ticket. Tell us a little about yourself.</p>
          <fieldset className="ticket-selector">
            <legend>
              Choose your ticket <span className="required">*</span>
            </legend>
            {tickets.map((t) => (
              <label
                key={t._id}
                className={`public-ticket ${selected === t._id ? 'selected' : ''} ${t.registered >= t.capacity ? 'sold-out' : ''}`}
              >
                <input
                  type="radio"
                  name="ticket-category"
                  value={t._id}
                  disabled={t.registered >= t.capacity || pending}
                  checked={selected === t._id}
                  onChange={() => setSelected(t._id)}
                />
                <div>
                  <strong>{t.name}</strong>
                  {t.description && <small>{t.description}</small>}
                  <small>
                    {t.registered >= t.capacity
                      ? 'Sold out'
                      : `${Math.min(t.capacity - t.registered, event.capacity - event.registered)} seats left`}
                  </small>
                </div>
                <span>Free</span>
              </label>
            ))}
          </fieldset>
          <DynamicForm
            fields={event.form}
            uploadFile={
              preview
                ? undefined
                : async (field, file) => {
                    const body = new FormData();
                    body.append('file', file);
                    return api(`/public/events/${event.slug}/files/${field.id}`, {
                      method: 'POST',
                      body,
                    });
                  }
            }
            onSubmit={submit}
            pending={pending}
            disabled={!tickets.some((t) => t.registered < t.capacity)}
            error={error}
            buttonLabel={preview ? 'Preview registration' : 'Confirm my registration'}
          />
          {preview && (
            <p className="preview-form-note">
              Preview only. No registration or email will be created.
            </p>
          )}
        </>
      )}
    </>
  );
}
