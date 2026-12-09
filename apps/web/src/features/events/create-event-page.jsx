import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, CalendarDays, MapPin, Image, Save } from 'lucide-react';
import { eventInputSchema } from '@eventora/shared';
import { useAuth } from '../../hooks/use-auth';
import { api, jsonBody } from '../../lib/api';
import { Button } from '../../components/ui/button';
import { Pending } from '../../components/common/feedback';
import { EventFields } from './event-fields';
import { DirtyGuard } from '../../hooks/use-event-draft';
export default function CreateEventPage() {
  const { organization } = useAuth();
  const navigate = useNavigate();
  const client = useQueryClient();
  const [input, setInput] = useState(() => ({
    ...eventInputSchema.parse({
      name: 'Untitled event',
      organizerName: organization?.name || '',
      contactEmail: organization?.email || '',
      contactPhone: organization?.phone || '',
    }),
    name: '',
  }));
  const [step, setStep] = useState(0),
    [error, setError] = useState(''),
    [createdId, setCreatedId] = useState(null);
  const create = useMutation({
    mutationFn: async () => {
      const result = eventInputSchema.safeParse(input);
      if (!result.success)
        throw new Error(
          result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
        );
      return api('/events', { method: 'POST', body: jsonBody(result.data) });
    },
    onSuccess: (event) => {
      setCreatedId(event._id);
      void client.invalidateQueries({ queryKey: ['events'] });
      void client.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (e) => setError(e.message),
  });
  useEffect(() => {
    if (createdId) navigate(`/app/events/${createdId}`);
  }, [createdId, navigate]);
  function update(key, value) {
    setInput((v) => ({ ...v, [key]: value }));
    setError('');
  }
  function next() {
    if (step === 0 && input.name.trim().length < 2)
      return setError('Give your event a name with at least two characters.');
    if (step === 1 && input.startsAt && input.endsAt && input.endsAt <= input.startsAt)
      return setError('Your event must end after it starts.');
    setError('');
    setStep(step + 1);
  }
  const steps = [
    { title: 'The essentials', description: 'Give your idea a name', icon: CalendarDays },
    { title: 'Time & place', description: 'Set the details', icon: MapPin },
    { title: 'Make it yours', description: 'Add a little character', icon: Image },
  ];
  return (
    <>
      <DirtyGuard dirty={!!input.name && !createdId} />
      <div className="page-heading">
        <div>
          <Link to="/app/events" className="breadcrumb-link">
            Events
          </Link>
          <h1>Let’s bring your idea to life.</h1>
          <p>Start with the essentials. You can fine-tune everything later.</p>
        </div>
        <Button
          variant="outline"
          onClick={() => create.mutate()}
          disabled={create.isPending || input.name.trim().length < 2}
        >
          <Save size={16} />
          Save as draft
        </Button>
      </div>
      <div className="wizard-layout">
        <aside className="wizard-steps">
          {steps.map((s, i) => (
            <button
              key={s.title}
              className={`wizard-step ${step === i ? 'active' : ''} ${step > i ? 'complete' : ''}`}
              onClick={() => {
                if (i < step) setStep(i);
              }}
              disabled={i > step}
            >
              <span>{step > i ? <Check size={18} /> : <s.icon size={18} />}</span>
              <div>
                <strong>{s.title}</strong>
                <small>{s.description}</small>
              </div>
            </button>
          ))}
          <div className="wizard-note">
            <strong>A draft is a good start.</strong>
            <p>
              You don’t need every detail yet. Save your progress and come back when inspiration
              strikes.
            </p>
          </div>
        </aside>
        <section className="panel wizard-panel">
          <div className="panel-heading">
            <div>
              <span className="small-kicker">STEP {step + 1} OF 3</span>
              <h2>{steps[step].title}</h2>
            </div>
          </div>
          <div className="panel-body">
            <EventFields input={input} update={update} step={step} />
            {error && (
              <p className="inline-error" role="alert">
                {error}
              </p>
            )}
          </div>
          <div className="form-footer">
            <Button
              variant="outline"
              disabled={step === 0 || create.isPending}
              onClick={() => setStep(step - 1)}
            >
              Back
            </Button>
            {step < 2 ? (
              <Button onClick={next}>Continue</Button>
            ) : (
              <Button onClick={() => create.mutate()} disabled={create.isPending}>
                {create.isPending ? <Pending>Creating event…</Pending> : 'Create event'}
              </Button>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
