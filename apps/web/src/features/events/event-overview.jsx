import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  CalendarDays,
  MapPin,
  Users,
  Ticket,
  LayoutTemplate,
  ListChecks,
  Check,
  Circle,
  ExternalLink,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useEventContext } from './event-workspace';
import { EventArtwork, formatDate } from '../dashboard/dashboard-page';
import { Button } from '../../components/ui/button';
import { ErrorState, Skeleton } from '../../components/common/feedback';
import { TrendChart } from '../analytics/trend-chart';
export default function EventOverview() {
  const { event, tickets } = useEventContext();
  const query = useQuery({
    queryKey: ['analytics', event._id],
    queryFn: ({ signal }) => api(`/events/${event._id}/analytics`, { signal }),
  });
  const checks = [
    {
      label: 'Add event details',
      description: 'A time, a place and a way to reach you.',
      done: !!(
        event.startsAt &&
        event.endsAt &&
        event.venue &&
        event.contactEmail &&
        event.organizerName
      ),
      link: 'details',
      icon: CalendarDays,
    },
    {
      label: 'Design your landing page',
      description: 'Set the scene for your next gathering.',
      done:
        event.landing.sections.some((s) => s.type === 'hero' && s.enabled) &&
        event.landing.sections.some((s) => s.type === 'registration' && s.enabled),
      link: 'landing',
      icon: LayoutTemplate,
    },
    {
      label: 'Build your registration form',
      description: 'Ask the questions that matter.',
      done: event.form.length >= 2,
      link: 'form',
      icon: ListChecks,
    },
    {
      label: 'Create free ticket categories',
      description: 'Make room for the right people.',
      done: tickets.length > 0,
      link: 'tickets',
      icon: Ticket,
    },
  ];
  return (
    <div className="event-overview">
      <div className="event-overview-main">
        <div className="metrics metrics-three">
          <div className="metric">
            <div className="row-between">
              <span>Registrations</span>
              <Users size={18} />
            </div>
            <strong>{event.registered}</strong>
            <small>Across all ticket categories</small>
          </div>
          <div className="metric">
            <div className="row-between">
              <span>Seats available</span>
              <Ticket size={18} />
            </div>
            <strong>{event.capacity - event.registered}</strong>
            <small>Of {event.capacity} total seats</small>
          </div>
          <div className="metric">
            <div className="row-between">
              <span>Ticket categories</span>
              <ListChecks size={18} />
            </div>
            <strong>{tickets.length}</strong>
            <small>All registrations are free</small>
          </div>
        </div>
        {event.status !== 'published' && event.status !== 'cancelled' && (
          <section className="panel section-block">
            <div className="panel-heading">
              <div>
                <h2>A few steps to your opening moment</h2>
                <p>Finish the essentials, then share your event with the world.</p>
              </div>
              <span className="muted">{checks.filter((c) => c.done).length}/4</span>
            </div>
            <div className="setup-list">
              {checks.map((c) => (
                <Link to={c.link} key={c.link}>
                  <span className={`setup-check ${c.done ? 'done' : ''}`}>
                    {c.done ? <Check size={16} /> : <Circle size={16} />}
                  </span>
                  <div>
                    <strong>{c.label}</strong>
                    <small>{c.description}</small>
                  </div>
                  <c.icon size={20} />
                </Link>
              ))}
            </div>
          </section>
        )}
        <section className="panel section-block">
          <div className="panel-heading">
            <div>
              <h2>Registration activity</h2>
              <p>Last 30 days · UTC</p>
            </div>
            <Link className="text-link" to="participants">
              View participants
            </Link>
          </div>
          {query.isPending ? (
            <Skeleton rows={2} />
          ) : query.isError ? (
            <ErrorState error={query.error} retry={() => void query.refetch()} />
          ) : (
            <TrendChart data={query.data.trend} />
          )}
        </section>
        <section className="panel section-block">
          <div className="panel-heading">
            <h2>Ticket breakdown</h2>
            <Link className="text-link" to="tickets">
              Manage tickets
            </Link>
          </div>
          {tickets.length ? (
            <div className="ticket-breakdown">
              {tickets.map((t) => (
                <div key={t._id}>
                  <div className="row-between">
                    <strong>{t.name}</strong>
                    <span>
                      {t.registered} / {t.capacity}
                    </span>
                  </div>
                  <progress
                    value={t.registered}
                    max={t.capacity}
                    aria-label={`${t.name} allocation`}
                  />
                  <small className="muted">{t.capacity - t.registered} seats available</small>
                </div>
              ))}
            </div>
          ) : (
            <p className="panel-body muted">Add a ticket category to get started.</p>
          )}
        </section>
      </div>
      <aside className="event-summary panel">
        <EventArtwork event={event} />
        <div className="panel-body">
          <span className="small-kicker">THE DETAILS</span>
          <h2>{event.name}</h2>
          <p>
            <CalendarDays size={17} />
            {formatDate(event.startsAt, {
              dateStyle: 'medium',
              timeStyle: 'short',
              timeZone: event.timezone,
            })}
          </p>
          <p>
            <MapPin size={17} />
            {event.venue || 'Venue to be confirmed'}
          </p>
          <p>
            <Users size={17} />
            {event.organizerName || 'Organizer to be confirmed'}
          </p>
          <hr />
          <span className="small-kicker">REGISTRATION</span>
          <p>
            {event.registrationState === 'closed'
              ? 'Manually closed'
              : 'Open, subject to dates & capacity'}
          </p>
          <small className="muted">
            {event.registrationOpensAt
              ? `Opens ${formatDate(event.registrationOpensAt)}`
              : 'No opening restriction'}
            <br />
            {event.registrationClosesAt
              ? `Closes ${formatDate(event.registrationClosesAt)}`
              : 'Closes at event end or when full'}
          </small>
          <Button className="full-width" variant="outline" asChild>
            <Link to={`/app/preview/${event._id}`}>
              <ExternalLink size={16} />
              Preview event page
            </Link>
          </Button>
        </div>
      </aside>
    </div>
  );
}
