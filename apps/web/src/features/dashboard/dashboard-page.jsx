import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Plus, CalendarDays, Radio, Users, Clock, MapPin, ArrowUpRight } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../hooks/use-auth';
import { Button } from '../../components/ui/button';
import { EmptyState, ErrorState, Skeleton, Status } from '../../components/common/feedback';
import { TrendChart } from '../analytics/trend-chart';
export function formatDate(date, options) {
  if (!date) return 'Date to be confirmed';
  return new Intl.DateTimeFormat(
    'en-IN',
    options || { month: 'short', day: 'numeric', year: 'numeric' },
  ).format(new Date(date));
}
export function EventArtwork({ event, compact = false }) {
  return (
    <div
      className={`event-artwork ${compact ? 'compact' : ''} art-${event.category.toLowerCase()}`}
    >
      {event.banner ? (
        <img src={event.banner} alt="" loading="lazy" />
      ) : (
        <>
          <div className="art-circle" />
          <div className="art-lines" />
          <span>
            {event.category}
            <strong>{event.name}</strong>
          </span>
        </>
      )}
    </div>
  );
}
export function EventCard({ event }) {
  return (
    <Link className="event-card" to={`/app/events/${event._id}`}>
      <EventArtwork event={event} />
      <div className="event-card-body">
        <div className="row-between">
          <span className="event-category">{event.category}</span>
          <Status value={event.moderationStatus === 'taken_down' ? 'taken_down' : event.status} />
        </div>
        <h3>{event.name}</h3>
        <div className="event-meta">
          <span>
            <CalendarDays size={14} />
            {formatDate(event.startsAt)}
          </span>
          <span>
            <MapPin size={14} />
            {event.mode === 'online' ? 'Online event' : event.venue || 'Venue to be confirmed'}
          </span>
        </div>
        <div className="event-card-footer">
          <span>
            <Users size={14} />
            {event.registered} registered
          </span>
          <span>{Math.max(0, event.capacity - event.registered)} seats left</span>
        </div>
      </div>
    </Link>
  );
}
export default function DashboardPage() {
  const { organization } = useAuth();
  const query = useQuery({
    queryKey: ['dashboard'],
    queryFn: ({ signal }) => api('/dashboard', { signal }),
  });
  if (query.isPending) return <Skeleton rows={6} />;
  if (query.isError) return <ErrorState error={query.error} retry={() => void query.refetch()} />;
  const data = query.data;
  const metrics = [
    {
      label: 'Total events',
      value: data.totalEvents,
      icon: CalendarDays,
      note: 'Every idea, in one place',
    },
    {
      label: 'Active events',
      value: data.activeEvents,
      icon: Radio,
      note: 'Published and yet to finish',
    },
    {
      label: 'Total registrations',
      value: data.totalRegistrations,
      icon: Users,
      note: 'People coming together',
    },
    {
      label: 'Upcoming / past',
      value: `${data.upcomingEvents} / ${data.pastEvents}`,
      icon: Clock,
      note: 'What’s next and what’s been',
    },
  ];
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="small-kicker">{organization?.name}</span>
          <h1>Overview</h1>
          <p>Your events, registrations and recent activity.</p>
        </div>
        <Button asChild>
          <Link to="/app/events/new">
            <Plus size={17} />
            Create event
          </Link>
        </Button>
      </div>
      <div className="metrics">
        {metrics.map((m) => (
          <div className="metric" key={m.label}>
            <div className="row-between">
              <span>{m.label}</span>
              <m.icon size={18} />
            </div>
            <strong>{m.value}</strong>
          </div>
        ))}
      </div>
      <div className="dashboard-middle">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Registration activity</h2>
              <p>The last 30 days · UTC</p>
            </div>
            <span className="chart-legend">
              <i />
              Registrations
            </span>
          </div>
          <TrendChart data={data.trend} />
        </section>
        <section className="panel past-events">
          <div className="panel-heading">
            <div>
              <h2>Past events</h2>
              <p>Your recent gatherings</p>
            </div>
            <Clock size={18} className="muted" />
          </div>
          {data.past?.length ? (
            <div className="past-event-list">
              {data.past.map((event) => (
                <Link key={event._id} to={`/app/events/${event._id}`}>
                  <div>
                    <strong>{event.name}</strong>
                    <small>
                      {formatDate(event.endsAt)} ? {event.registered} registered
                    </small>
                  </div>
                  <ArrowUpRight size={17} />
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState title="No past events yet" text="Completed events will appear here." />
          )}
        </section>
      </div>
      <section className="section-block">
        <div className="section-heading">
          <div>
            <h2>Upcoming events</h2>
          </div>
          <Link className="text-link" to="/app/events">
            View all events
          </Link>
        </div>
        {data.upcoming.length ? (
          <div className="event-grid">
            {data.upcoming.map((e) => (
              <EventCard event={e} key={e._id} />
            ))}
          </div>
        ) : (
          <div className="panel">
            <EmptyState
              title="Your next gathering starts here"
              text="Create an event, make it your own, and give people something to look forward to."
              action={
                <Button asChild variant="outline">
                  <Link to="/app/events/new">
                    <Plus size={16} />
                    Create your first event
                  </Link>
                </Button>
              }
            />
          </div>
        )}
      </section>
      <section className="panel section-block">
        <div className="panel-heading">
          <div>
            <h2>Recent registrations</h2>
          </div>
          <Users size={20} className="muted" />
        </div>
        {data.recentRegistrations.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Participant</th>
                  <th>Event</th>
                  <th>Ticket</th>
                  <th>Registered</th>
                </tr>
              </thead>
              <tbody>
                {data.recentRegistrations.map((r) => (
                  <tr key={r._id}>
                    <td>
                      <div className="person-cell">
                        <span className="person-avatar">{r.name.slice(0, 1)}</span>
                        <div>
                          <strong>{r.name}</strong>
                          <small>{r.email}</small>
                        </div>
                      </div>
                    </td>
                    <td>{r.eventName}</td>
                    <td>{r.ticketName}</td>
                    <td className="muted">{formatDate(r.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title="The guest list is still open"
            text="Once someone registers, you’ll see them here."
          />
        )}
      </section>
    </>
  );
}
