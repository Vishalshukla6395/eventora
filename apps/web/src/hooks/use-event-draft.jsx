import { useState, useCallback } from 'react';
import { useBeforeUnload, useBlocker } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { eventInputSchema } from '@eventora/shared';
import { api, jsonBody } from '../lib/api';
import { Confirm } from '../components/ui/dialog';
export function DirtyGuard({ dirty }) {
  const blocker = useBlocker(dirty);
  useBeforeUnload(
    useCallback(
      (e) => {
        if (dirty) {
          e.preventDefault();
          e.returnValue = '';
        }
      },
      [dirty],
    ),
  );
  return (
    <Confirm
      open={blocker.state === 'blocked'}
      onOpenChange={(open) => {
        if (!open && blocker.state === 'blocked') blocker.reset();
      }}
      title="Leave without saving?"
      description="Your latest changes haven’t been saved. Save them first to keep your work."
      confirmLabel="Discard changes"
      cancelLabel="Keep editing"
      destructive
      onConfirm={() => {
        if (blocker.state === 'blocked') blocker.proceed();
      }}
    />
  );
}
export function useEventDraft(event) {
  const [input, setInput] = useState(() => eventInputSchema.parse(event));
  const [saved, setSaved] = useState(() => ({
    input: eventInputSchema.parse(event),
    revision: event.revision,
  }));
  const client = useQueryClient();
  const dirty = JSON.stringify(input) !== JSON.stringify(saved.input);
  const mutation = useMutation({
    mutationFn: async () => {
      const parsed = eventInputSchema.safeParse(input);
      if (!parsed.success)
        throw new Error(
          parsed.error.issues
            .map((i) => `${i.path.join('.')}: ${i.message}`)
            .slice(0, 4)
            .join('; '),
        );
      return api(`/events/${event._id}`, {
        method: 'PUT',
        body: jsonBody({
          revision:
            JSON.stringify(eventInputSchema.parse(event)) === JSON.stringify(saved.input)
              ? event.revision
              : saved.revision,
          input: parsed.data,
        }),
      });
    },
    onSuccess: (updated) => {
      const clean = eventInputSchema.parse(updated);
      setInput(clean);
      setSaved({ input: clean, revision: updated.revision });
      client.setQueryData(['event', event._id], (old) => (old ? { ...old, event: updated } : old));
      void client.invalidateQueries({ queryKey: ['events'] });
      void client.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Changes saved');
    },
    onError: (e) => toast.error(e.message),
  });
  function update(key, value) {
    setInput((v) => ({ ...v, [key]: value }));
  }
  return {
    input,
    setInput,
    update,
    dirty,
    save: mutation.mutate,
    saving: mutation.isPending,
    error: mutation.error,
    guard: <DirtyGuard dirty={dirty} />,
  };
}
