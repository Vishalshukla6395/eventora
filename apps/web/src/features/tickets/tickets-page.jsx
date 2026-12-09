import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Ticket, Pencil, Trash2, Save } from 'lucide-react';
import { toast } from 'sonner';
import { ticketInputSchema } from '@eventora/shared';
import { useEventContext } from '../events/event-workspace';
import { useEventDraft } from '../../hooks/use-event-draft';
import { localDateValue, isoDateValue } from '../events/event-fields';
import { api, jsonBody } from '../../lib/api';
import { Button } from '../../components/ui/button';
import { Modal, Confirm } from '../../components/ui/dialog';
import { TextField } from '../../components/common/fields';
import { Pending, EmptyState } from '../../components/common/feedback';
export default function TicketsPage() {
  const { event, tickets } = useEventContext();
  const draft = useEventDraft(event);
  const client = useQueryClient();
  const [editing, setEditing] = useState(null),
    [removing, setRemoving] = useState(null),
    [error, setError] = useState('');
  const [values, setValues] = useState({ name: '', description: '', capacity: 100 });
  const mutation = useMutation({
    mutationFn: async () => {
      const result = ticketInputSchema.safeParse(values);
      if (!result.success) throw new Error(result.error.issues.map((i) => i.message).join('. '));
      return api(`/events/${event._id}/tickets${editing === 'new' ? '' : `/${editing._id}`}`, {
        method: editing === 'new' ? 'POST' : 'PUT',
        body: jsonBody(result.data),
      });
    },
    onSuccess: () => {
      setEditing(null);
      void client.invalidateQueries({ queryKey: ['event', event._id] });
      toast.success('Ticket category saved');
    },
    onError: (e) => setError(e.message),
  });
  const deletion = useMutation({
    mutationFn: () => api(`/events/${event._id}/tickets/${removing._id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setRemoving(null);
      void client.invalidateQueries({ queryKey: ['event', event._id] });
      toast.success('Ticket category removed');
    },
    onError: (e) => toast.error(e.message),
  });
  function open(ticket = 'new') {
    setValues(
      ticket === 'new'
        ? { name: '', description: '', capacity: 100 }
        : { name: ticket.name, description: ticket.description, capacity: ticket.capacity },
    );
    setError('');
    setEditing(ticket);
  }
  return (
    <>
      {draft.guard}
      <div className="content-header">
        <div>
          <h2>A place for everyone.</h2>
          <p>Create free ticket categories and set the size of your gathering.</p>
        </div>
        <Button onClick={() => open()} disabled={tickets.length >= 30}>
          <Plus size={16} />
          Add ticket category
        </Button>
      </div>
      <div className="ticket-layout">
        <div>
          {tickets.length ? (
            <div className="ticket-cards">
              {tickets.map((t) => (
                <section className="ticket-management-card" key={t._id}>
                  <div className="ticket-card-icon">
                    <Ticket size={24} />
                  </div>
                  <div className="ticket-card-content">
                    <div className="row-between">
                      <h3>{t.name}</h3>
                      <span className="free-label">FREE</span>
                    </div>
                    <p>{t.description || 'A place at your event.'}</p>
                    <progress
                      value={t.registered}
                      max={t.capacity}
                      aria-label={`${t.name} seats allocated`}
                    />
                    <div className="row-between ticket-allocation">
                      <span>{t.registered} registered</span>
                      <span>
                        {Math.max(0, t.capacity - t.registered)} of {t.capacity} seats available
                      </span>
                    </div>
                  </div>
                  <div className="ticket-card-actions">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Edit ${t.name}`}
                      onClick={() => open(t)}
                    >
                      <Pencil size={16} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete ${t.name}`}
                      disabled={t.registered > 0}
                      onClick={() => setRemoving(t)}
                    >
                      <Trash2 size={16} />
                    </Button>
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <div className="panel">
              <EmptyState
                title="The room is ready. Let’s add some tickets."
                text="General admission, student passes, community seats — make room for your people."
                action={
                  <Button variant="outline" onClick={() => open()}>
                    <Plus size={16} />
                    Create your first category
                  </Button>
                }
              />
            </div>
          )}
          <div className="info-note">
            <Ticket size={19} />
            <p>
              All tickets are free. Category limits and the overall event limit both apply. The
              first limit reached closes the available seats.
            </p>
          </div>
        </div>
        <section className="panel capacity-panel">
          <div className="panel-heading">
            <h3>Capacity & registration window</h3>
          </div>
          <div className="panel-body form-stack">
            <TextField
              label="Overall event capacity"
              type="number"
              min={Math.max(1, event.registered)}
              max={1000000}
              value={draft.input.capacity}
              onChange={(v) => draft.update('capacity', Number(v))}
              hint={`${event.registered} seats already allocated. This limit applies across all categories.`}
            />
            <TextField
              label="Registration opens"
              type="datetime-local"
              value={localDateValue(draft.input.registrationOpensAt)}
              onChange={(v) => draft.update('registrationOpensAt', isoDateValue(v))}
            />
            <TextField
              label="Registration closes"
              type="datetime-local"
              value={localDateValue(draft.input.registrationClosesAt)}
              onChange={(v) => draft.update('registrationClosesAt', isoDateValue(v))}
            />
            <small className="muted">
              Times use your device’s timezone. Leave dates empty to open immediately and close at
              event end or when full.
            </small>
            <Button onClick={() => draft.save()} disabled={!draft.dirty || draft.saving}>
              {draft.saving ? (
                <Pending />
              ) : (
                <>
                  <Save size={16} />
                  Save availability
                </>
              )}
            </Button>
          </div>
        </section>
      </div>
      <Modal
        open={!!editing}
        onOpenChange={(v) => {
          if (!v && !mutation.isPending) setEditing(null);
        }}
        title={editing === 'new' ? 'Make room for your people.' : 'Edit ticket category'}
        description="Every ticket is free. Set a name and a seat limit."
      >
        <form
          className="form-stack"
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate();
          }}
        >
          <TextField
            label="Category name"
            value={values.name}
            onChange={(name) => setValues({ ...values, name })}
            placeholder="e.g. General admission"
            required
          />
          <TextField
            label="Description"
            value={values.description}
            onChange={(description) => setValues({ ...values, description })}
            multiline
          />
          <TextField
            label="Number of seats"
            type="number"
            min={1}
            max={1000000}
            value={values.capacity}
            onChange={(v) => setValues({ ...values, capacity: Number(v) })}
            required
          />
          {error && (
            <p className="inline-error" role="alert">
              {error}
            </p>
          )}
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? <Pending /> : 'Save ticket category'}
          </Button>
        </form>
      </Modal>
      <Confirm
        open={!!removing}
        onOpenChange={(v) => {
          if (!v) setRemoving(null);
        }}
        title="Remove this category?"
        description="Only categories with no registrations can be removed. A published event must keep at least one category."
        confirmLabel="Remove category"
        destructive
        pending={deletion.isPending}
        onConfirm={() => deletion.mutate()}
      />
    </>
  );
}
