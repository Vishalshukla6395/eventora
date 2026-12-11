import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Copy, Globe, LockKeyhole, Trash2, Ban } from 'lucide-react';
import { toast } from 'sonner';
import { api, jsonBody } from '../../lib/api';
import { useEventContext } from './event-workspace';
import { Button } from '../../components/ui/button';
import { Confirm } from '../../components/ui/dialog';
export default function EventSettings() {
  const { event } = useEventContext();
  const [action, setAction] = useState('');
  const client = useQueryClient();
  const navigate = useNavigate();
  const mutation = useMutation({
    mutationFn: () =>
      action === 'delete'
        ? api(`/events/${event._id}`, { method: 'DELETE' })
        : api(`/events/${event._id}/actions`, { method: 'POST', body: jsonBody({ action }) }),
    onSuccess: () => {
      toast.success(action === 'delete' ? 'Event deleted' : 'Event updated');
      setAction('');
      void client.invalidateQueries({ queryKey: ['event', event._id] });
      void client.invalidateQueries({ queryKey: ['events'] });
      void client.invalidateQueries({ queryKey: ['dashboard'] });
      if (action === 'delete') navigate('/app/events');
    },
    onError: (e) => toast.error(e.message),
  });
  return (
    <>
      <div className="content-header">
        <div>
          <h2>Event settings</h2>
          <p>Manage visibility, availability and your event’s lifecycle.</p>
        </div>
      </div>
      <div className="settings-stack">
        <section className="panel">
          <div className="settings-row">
            <span className="settings-icon">
              <Globe size={22} />
            </span>
            <div>
              <h3>Public event link</h3>
              <p className="break-all">
                {window.location.origin}/event/{event.slug}
              </p>
              <small className="muted">
                {event.status === 'published' && event.moderationStatus !== 'taken_down'
                  ? 'Your page is live and accessible to anyone with the link.'
                  : 'The public link becomes accessible after publishing.'}
              </small>
            </div>
            <Button
              variant="outline"
              disabled={event.status !== 'published' || event.moderationStatus === 'taken_down'}
              onClick={() =>
                void navigator.clipboard
                  .writeText(`${window.location.origin}/event/${event.slug}`)
                  .then(() => toast.success('Link copied'))
                  .catch(() => toast.error('Copy the URL above'))
              }
            >
              <Copy size={16} />
              Copy link
            </Button>
          </div>
        </section>
        <section className="panel">
          <div className="settings-row">
            <span className="settings-icon">
              <Globe size={22} />
            </span>
            <div>
              <h3>Publication</h3>
              <p>
                {event.status === 'published'
                  ? 'Unpublishing hides the page. Existing participants are preserved.'
                  : 'Publish when your event details, form and tickets are ready.'}
              </p>
            </div>
            <Button
              variant="outline"
              disabled={event.status === 'cancelled'}
              onClick={() => setAction(event.status === 'published' ? 'unpublish' : 'publish')}
            >
              {event.status === 'published' ? 'Unpublish' : 'Publish'}
            </Button>
          </div>
          <div className="settings-row">
            <span className="settings-icon">
              <LockKeyhole size={22} />
            </span>
            <div>
              <h3>Registration availability</h3>
              <p>
                {event.registrationState === 'open'
                  ? 'Close registrations while keeping the published page visible.'
                  : 'Reopening still respects the registration window and seat limits.'}
              </p>
            </div>
            <Button
              variant="outline"
              disabled={event.status === 'cancelled'}
              onClick={() => setAction(event.registrationState === 'open' ? 'close' : 'open')}
            >
              {event.registrationState === 'open' ? 'Close registrations' : 'Reopen registrations'}
            </Button>
          </div>
        </section>
        <section className="panel danger-zone">
          <div className="panel-heading">
            <h3>Handle with care</h3>
          </div>
          <div className="settings-row">
            <span className="settings-icon">
              <Ban size={22} />
            </span>
            <div>
              <h3>Cancel event</h3>
              <p>
                Stop registrations and show a cancellation notice. Participant records are retained.
                This cannot be undone.
              </p>
            </div>
            <Button
              variant="outline"
              disabled={event.status === 'cancelled'}
              onClick={() => setAction('cancel')}
            >
              Cancel event
            </Button>
          </div>
          <div className="settings-row">
            <span className="settings-icon">
              <Trash2 size={22} />
            </span>
            <div>
              <h3>Delete event</h3>
              <p>
                {event.registered
                  ? 'Events with participants cannot be deleted. Cancel this event to preserve their records.'
                  : 'Permanently remove this event and its unused tickets.'}
              </p>
            </div>
            <Button
              variant="destructive"
              disabled={event.registered > 0}
              onClick={() => setAction('delete')}
            >
              Delete event
            </Button>
          </div>
        </section>
      </div>
      <Confirm
        open={!!action}
        onOpenChange={(v) => {
          if (!v && !mutation.isPending) setAction('');
        }}
        title={`${action[0]?.toUpperCase() || ''}${action.slice(1)} this event?`}
        description={
          action === 'delete'
            ? 'The event and unused tickets will be permanently removed.'
            : action === 'cancel'
              ? 'Cancellation is permanent. Participant records remain available, but new registrations will stop. Participants are not automatically emailed about cancellation; contact them separately.'
              : 'This changes what visitors can see or whether they can register. Saved event details will be used.'
        }
        destructive={['delete', 'cancel'].includes(action)}
        confirmLabel={action === 'delete' ? 'Delete permanently' : 'Confirm change'}
        pending={mutation.isPending}
        onConfirm={() => mutation.mutate()}
      />
    </>
  );
}
