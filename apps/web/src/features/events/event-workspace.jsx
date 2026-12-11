import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, NavLink, Outlet, useParams, useOutletContext } from 'react-router-dom';
import { ExternalLink, Eye, Globe, Link2 } from 'lucide-react';
import { toast } from 'sonner';
import { api, jsonBody } from '../../lib/api';
import { Button } from '../../components/ui/button';
import { Skeleton, ErrorState, Status, Pending } from '../../components/common/feedback';
export function useEventContext() {
  return useOutletContext();
}
export default function EventWorkspace() {
  const { eventId } = useParams();
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ['event', eventId],
    queryFn: ({ signal }) => api(`/events/${eventId}`, { signal }),
  });
  const publish = useMutation({
    mutationFn: () =>
      api(`/events/${eventId}/actions`, { method: 'POST', body: jsonBody({ action: 'publish' }) }),
    onSuccess: () => {
      toast.success('Your event is live');
      void client.invalidateQueries({ queryKey: ['event', eventId] });
      void client.invalidateQueries({ queryKey: ['events'] });
      void client.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (e) => toast.error(e.message),
  });
  if (query.isPending) return <Skeleton rows={7} />;
  if (query.isError) return <ErrorState error={query.error} retry={() => void query.refetch()} />;
  const { event } = query.data;
  const tabs = [
    ['', 'Overview'],
    ['details', 'Event details'],
    ['landing', 'Landing page'],
    ['form', 'Registration form'],
    ['tickets', 'Tickets'],
    ['participants', 'Participants'],
    ['settings', 'Settings'],
  ];
  return (
    <>
      <div className="event-heading">
        <div>
          <Link to="/app/events" className="breadcrumb-link">
            All events
          </Link>
          <div className="row wrap">
            <h1>{event.name}</h1>
            <Status value={event.status} />
          </div>
          <p>
            {event.category} <span className="text-dot">·</span>{' '}
            {event.mode === 'online' ? 'Online event' : event.venue || 'Venue to be confirmed'}
          </p>
        </div>
        <div className="row wrap">
          <Button
            variant="outline"
            size="icon"
            aria-label="Copy public link"
            disabled={event.status !== 'published' || event.moderationStatus === 'taken_down'}
            onClick={() =>
              void navigator.clipboard
                .writeText(`${window.location.origin}/event/${event.slug}`)
                .then(() => toast.success('Public link copied'))
                .catch(() => toast.error('Copy the event URL from the public page'))
            }
          >
            <Link2 size={17} />
          </Button>
          <Button variant="outline" asChild>
            <Link to={`/app/preview/${event._id}`}>
              <Eye size={16} />
              Preview
            </Link>
          </Button>
          {event.moderationStatus === 'taken_down' ? (
            <Button variant="outline" disabled>
              Event taken down
            </Button>
          ) : event.status === 'published' ? (
            <Button asChild>
              <a href={`/event/${event.slug}`} target="_blank" rel="noreferrer">
                <ExternalLink size={16} />
                View event
              </a>
            </Button>
          ) : (
            event.status !== 'cancelled' && (
              <Button onClick={() => publish.mutate()} disabled={publish.isPending}>
                {publish.isPending ? (
                  <Pending>Publishing…</Pending>
                ) : (
                  <>
                    <Globe size={16} />
                    Publish event
                  </>
                )}
              </Button>
            )
          )}
        </div>
      </div>
      <nav className="event-tabs" aria-label="Event management">
        {tabs.map(([path, label]) => (
          <NavLink
            key={path}
            end
            to={path ? `/app/events/${eventId}/${path}` : `/app/events/${eventId}`}
          >
            {label}
          </NavLink>
        ))}
      </nav>
      {event.moderationStatus === 'taken_down' && (
        <div className="inline-error" role="status">
          <strong>This event has been taken down by platform moderation.</strong>
          <p>{event.moderationReason} Contact support to request a review.</p>
        </div>
      )}
      <Outlet context={query.data} />
    </>
  );
}
