import { Save } from 'lucide-react';
import { useEventContext } from './event-workspace';
import { useEventDraft } from '../../hooks/use-event-draft';
import { Button } from '../../components/ui/button';
import { Pending } from '../../components/common/feedback';
import { EventFields } from './event-fields';
export default function EventDetails() {
  const { event } = useEventContext();
  const draft = useEventDraft(event);
  return (
    <>
      {draft.guard}
      <div className="content-header">
        <div>
          <h2>Set the scene.</h2>
          <p>The practical details your participants need.</p>
        </div>
        <Button onClick={() => draft.save()} disabled={!draft.dirty || draft.saving}>
          {draft.saving ? (
            <Pending />
          ) : (
            <>
              <Save size={16} />
              Save changes
            </>
          )}
        </Button>
      </div>
      <div className="details-grid">
        {['The essentials', 'Time & organizer', 'Branding & capacity'].map((title, step) => (
          <section className="panel" key={title}>
            <div className="panel-heading">
              <h3>{title}</h3>
            </div>
            <div className="panel-body">
              <EventFields input={draft.input} update={draft.update} step={step} />
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
