import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { CalendarDays, Check, Download, MapPin, Mail, Printer, Ticket } from 'lucide-react';
import { api, publicApiBase } from '../../lib/api';
import { Brand } from '../../layouts/workspace';
import { Button } from '../../components/ui/button';
import { ErrorState, Skeleton } from '../../components/common/feedback';
export default function TicketPage() {
  const { token } = useParams();
  const query = useQuery({
    queryKey: ['ticket', token],
    queryFn: ({ signal }) => api(`/public/tickets/${token}`, { signal }),
    retry: false,
  });
  const unavailable = query.data?.status === 'unavailable';
  const changed = unavailable || query.data?.status === 'cancelled';
  return (
    <main className="confirmation-page">
      <Link to="/">
        <Brand />
      </Link>
      {query.isPending ? (
        <Skeleton rows={5} />
      ) : query.isError ? (
        <ErrorState error={query.error} retry={() => void query.refetch()} />
      ) : (
        <>
          <div className={`confirmation-icon ${changed ? 'cancelled' : ''}`}>
            {changed ? <Ticket size={30} /> : <Check size={32} />}
          </div>
          <span className="small-kicker">{changed ? 'EVENT UPDATE' : 'GREAT THINGS AWAIT'}</span>
          <h1>
            {unavailable
              ? 'This event is currently unavailable.'
              : query.data.status === 'cancelled'
                ? 'This event has been cancelled.'
                : 'You’re on the list.'}
          </h1>
          <p className="confirmation-intro">
            {changed
              ? 'Please contact the organizer for details. Your registration record is retained.'
              : `A place for you, ${query.data.name}. We’re looking forward to seeing you.`}
          </p>
          <section className="confirmation-ticket">
            <div className="confirmation-ticket-top">
              <span className="small-kicker">YOUR EVENT TICKET</span>
              <span className="free-label">FREE ADMISSION</span>
            </div>
            <h2>{query.data.eventName}</h2>
            <div className="confirmation-ticket-details">
              <div>
                <p>
                  <CalendarDays size={17} />
                  {query.data.eventStartsAt
                    ? new Date(query.data.eventStartsAt).toLocaleString('en-IN', {
                        dateStyle: 'long',
                        timeStyle: 'short',
                        timeZone: query.data.eventTimezone || 'UTC',
                      })
                    : 'Date to be confirmed'}
                  {query.data.eventStartsAt && (
                    <small> · {query.data.eventTimezone || 'UTC'}</small>
                  )}
                </p>
                <p>
                  <MapPin size={17} />
                  {query.data.eventVenue}
                </p>
                <div className="ticket-guest">
                  <span>GUEST</span>
                  <strong>{query.data.name}</strong>
                </div>
                <div className="ticket-guest">
                  <span>TICKET CATEGORY</span>
                  <strong>{query.data.ticketName}</strong>
                </div>
              </div>
              <img
                className="confirmation-qr"
                src={`${publicApiBase}/public/tickets/${token}/qr`}
                alt="Ticket QR code. Keep this private; it gives access to your ticket."
              />
            </div>
            <div className="confirmation-ticket-bottom">
              <code>{query.data.registrationId}</code>
              <small>Keep your ticket safe. Your QR code is personal.</small>
            </div>
          </section>
          <div className="confirmation-actions">
            <Button asChild>
              <a href={`${publicApiBase}/public/tickets/${token}/download`} download>
                <Download size={17} />
                Download ticket
              </a>
            </Button>
            <Button variant="outline" onClick={() => window.print()}>
              <Printer size={17} />
              Print ticket
            </Button>
          </div>
          {!changed && (
            <div
              className={`email-notice ${query.data.emailStatus === 'sent' ? 'email-sent' : ''}`}
            >
              <Mail size={20} />
              <div>
                <strong>
                  {query.data.emailStatus === 'sent'
                    ? 'Confirmation email accepted for delivery.'
                    : 'Your place is confirmed. Save your ticket here.'}
                </strong>
                <p>
                  {query.data.emailStatus === 'sent'
                    ? 'Check your inbox, and your spam folder if it hasn’t arrived.'
                    : 'Email confirmation is currently unavailable. Your registration is safe; the organizer can retry delivery.'}
                </p>
              </div>
            </div>
          )}
        </>
      )}
      <footer>Made possible with Eventora. Made special by you.</footer>
    </main>
  );
}
