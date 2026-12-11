import { useState } from 'react';
import {
  Plus,
  Save,
  Trash2,
  Copy,
  ListChecks,
  Eye,
  SlidersHorizontal,
  Type,
  Mail,
  Phone,
  Building2,
  GraduationCap,
  Briefcase,
} from 'lucide-react';
import { toast } from 'sonner';
import { fieldLabels, fieldTypes, formSchema, uploadMimeTypes } from '@eventora/shared';
import { useEventContext } from '../events/event-workspace';
import { useEventDraft } from '../../hooks/use-event-draft';
import { Button } from '../../components/ui/button';
import { Modal, Confirm } from '../../components/ui/dialog';
import { Field, TextField } from '../../components/common/fields';
import { Pending } from '../../components/common/feedback';
import { SortableList } from '../../components/common/sortable-list';
import { DynamicForm } from './dynamic-form';
const presets = [
  { label: 'Full name', type: 'text', id: 'fullName', icon: Type },
  { label: 'Phone number', type: 'phone', id: 'phone', icon: Phone },
  { label: 'College / university', type: 'text', id: 'college', icon: GraduationCap },
  { label: 'Company', type: 'text', id: 'company', icon: Building2 },
  { label: 'Designation', type: 'text', id: 'designation', icon: Briefcase },
  { label: 'Course / branch', type: 'text', id: 'course', icon: GraduationCap },
  { label: 'Year of study', type: 'select', id: 'year', icon: GraduationCap },
];
export default function FormBuilderPage() {
  const { event } = useEventContext();
  const draft = useEventDraft(event);
  const [selected, setSelected] = useState(event.form[0]?.id),
    [add, setAdd] = useState(false),
    [remove, setRemove] = useState(null),
    [pane, setPane] = useState('preview');
  const fields = draft.input.form,
    field = fields.find((f) => f.id === selected);
  const parsed = formSchema.safeParse(fields);
  const locked = field?.id === 'email';
  const identityType = field && ['email', 'fullName'].includes(field.id);
  function update(patch) {
    draft.update(
      'form',
      fields.map((f) => (f.id === selected ? { ...f, ...patch } : f)),
    );
  }
  function addField(type, label = fieldLabels[type], id = crypto.randomUUID()) {
    const newField = {
      id,
      type,
      label,
      required: false,
      placeholder: '',
      help: '',
      options: ['select', 'radio', 'checkbox'].includes(type) ? ['Option 1', 'Option 2'] : [],
      defaultValue: '',
    };
    draft.update('form', [...fields, newField]);
    setSelected(id);
    setAdd(false);
    setPane('settings');
  }
  function select(id) {
    setSelected(id);
    if (window.innerWidth < 1050) setPane('settings');
  }
  return (
    <>
      {draft.guard}
      <div className="builder-toolbar">
        <div>
          <h2>Registration form</h2>
          <span className="save-status" role="status">
            {draft.saving ? 'Saving…' : draft.dirty ? 'Unsaved changes' : 'All changes saved'}
          </span>
        </div>
        <span className="muted builder-subnote">Email is required for ticket delivery.</span>
        <Button onClick={() => draft.save()} disabled={!draft.dirty || draft.saving}>
          {draft.saving ? (
            <Pending />
          ) : (
            <>
              <Save size={16} />
              Save form
            </>
          )}
        </Button>
      </div>
      <div className="editor-mobile-tabs">
        {[
          ['fields', ListChecks, 'Fields'],
          ['preview', Eye, 'Preview'],
          ['settings', SlidersHorizontal, 'Settings'],
        ].map(([id, Icon, label]) => (
          <button key={id} className={pane === id ? 'active' : ''} onClick={() => setPane(id)}>
            <Icon size={16} />
            {label}
          </button>
        ))}
      </div>
      <div className={`form-editor pane-${pane}`}>
        <aside className="editor-sections">
          <div className="editor-pane-title">
            <h3>Form fields</h3>
            <span>{fields.length}/40</span>
          </div>
          <SortableList items={fields} onChange={(v) => draft.update('form', v)}>
            {(f) => (
              <button
                className={`section-list-button ${selected === f.id ? 'active' : ''}`}
                onClick={() => select(f.id)}
              >
                {f.type === 'email' ? <Mail size={15} /> : <Type size={15} />}
                <span>
                  {f.label}
                  {f.required ? ' *' : ''}
                </span>
              </button>
            )}
          </SortableList>
          <Button
            variant="outline"
            className="add-section-button"
            disabled={fields.length >= 40}
            onClick={() => setAdd(true)}
          >
            <Plus size={16} />
            Add field
          </Button>
        </aside>
        <div className="form-preview-canvas">
          <div className="form-preview-heading">
            <span className="small-kicker">PARTICIPANT VIEW</span>
            <h3>Reserve your place</h3>
          </div>
          {parsed.success ? (
            <DynamicForm
              key={JSON.stringify(fields)}
              fields={fields}
              buttonLabel="Test form validation"
              onSubmit={() =>
                toast.success('Looks good. This preview does not create a registration.')
              }
            />
          ) : (
            <div className="inline-error">
              {parsed.error.issues.map((i) => i.message).join('. ')}
            </div>
          )}
          <small className="form-preview-note">
            <Eye size={14} />
            Live preview · submissions are not saved
          </small>
        </div>
        <aside className="editor-properties">
          <div className="editor-pane-title">
            <h3>Field settings</h3>
            <SlidersHorizontal size={16} />
          </div>
          {field && (
            <div className="editor-properties-body form-stack">
              <TextField
                label="Field label"
                value={field.label}
                onChange={(label) => update({ label })}
              />
              <Field label="Field type">
                {(id) => (
                  <select
                    id={id}
                    value={field.type}
                    disabled={identityType}
                    onChange={(e) => {
                      const type = e.target.value;
                      update({
                        type,
                        options: ['select', 'radio', 'checkbox'].includes(type)
                          ? ['Option 1', 'Option 2']
                          : [],
                        defaultValue: '',
                      });
                    }}
                  >
                    {fieldTypes.map((v) => (
                      <option key={v} value={v}>
                        {fieldLabels[v]}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              <label className="toggle-row">
                <input
                  type="checkbox"
                  checked={field.required}
                  disabled={locked}
                  onChange={(e) => update({ required: e.target.checked })}
                />
                Required field
              </label>
              {locked && (
                <p className="editor-tip">
                  Email stays required so every participant receives a confirmation and ticket.
                </p>
              )}
              <TextField
                label="Placeholder"
                value={field.placeholder}
                onChange={(placeholder) => update({ placeholder })}
              />
              <TextField
                label="Help text"
                value={field.help}
                onChange={(help) => update({ help })}
                multiline
              />
              {['select', 'radio', 'checkbox'].includes(field.type) && (
                <TextField
                  label="Options"
                  value={field.options.join('\n')}
                  multiline
                  onChange={(v) => update({ options: v.split('\n') })}
                  hint="One unique option per line. Remove empty lines before saving."
                />
              )}
              {!['checkbox', 'file'].includes(field.type) && (
                <TextField
                  label="Default value"
                  value={field.defaultValue}
                  onChange={(defaultValue) => update({ defaultValue })}
                />
              )}
              {field.type === 'file' && (
                <>
                  <fieldset className="options-field">
                    <legend>Allowed file formats</legend>
                    {uploadMimeTypes.map((type) => (
                      <label key={type}>
                        <input
                          type="checkbox"
                          checked={(field.acceptedTypes || uploadMimeTypes).includes(type)}
                          onChange={(e) =>
                            update({
                              acceptedTypes: e.target.checked
                                ? [...(field.acceptedTypes || uploadMimeTypes), type]
                                : (field.acceptedTypes || uploadMimeTypes).filter(
                                    (value) => value !== type,
                                  ),
                            })
                          }
                        />
                        {type === 'application/pdf'
                          ? 'PDF document'
                          : type.split('/')[1].toUpperCase()}
                      </label>
                    ))}
                  </fieldset>
                  <TextField
                    label="Maximum file size (MB)"
                    type="number"
                    min={1}
                    max={5}
                    value={field.maxFileSizeMB || 5}
                    onChange={(value) => update({ maxFileSizeMB: Number(value) })}
                  />
                  <p className="field-hint">
                    Attachments are private. Only this workspace can download submitted files.
                  </p>
                </>
              )}
              {['text', 'textarea', 'number'].includes(field.type) && (
                <div className="form-grid">
                  <TextField
                    label={field.type === 'number' ? 'Minimum value' : 'Min length'}
                    type="number"
                    value={field.min ?? ''}
                    onChange={(v) => update({ min: v === '' ? undefined : Number(v) })}
                  />
                  <TextField
                    label={field.type === 'number' ? 'Maximum value' : 'Max length'}
                    type="number"
                    value={field.max ?? ''}
                    onChange={(v) => update({ max: v === '' ? undefined : Number(v) })}
                  />
                </div>
              )}
              <div className="section-actions">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={fields.length >= 40}
                  onClick={() => {
                    const copy = {
                      ...structuredClone(field),
                      id: crypto.randomUUID(),
                      label: `${field.label} (copy)`,
                    };
                    draft.update('form', [...fields, copy]);
                    setSelected(copy.id);
                  }}
                >
                  <Copy size={14} />
                  Duplicate
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  disabled={locked}
                  aria-label="Remove field"
                  onClick={() => setRemove(field.id)}
                >
                  <Trash2 size={16} />
                </Button>
              </div>
            </div>
          )}
        </aside>
      </div>
      <Modal
        open={add}
        onOpenChange={setAdd}
        title="What would you like to know?"
        description="Start with a common question or create your own."
      >
        <h4 className="picker-label">QUICK PRESETS</h4>
        <div className="preset-grid">
          {presets.map((p) => (
            <button
              key={p.id}
              disabled={fields.some((f) => f.id === p.id)}
              onClick={() => addField(p.type, p.label, p.id)}
            >
              <p.icon size={18} />
              {p.label}
            </button>
          ))}
        </div>
        <h4 className="picker-label">BUILD YOUR OWN</h4>
        <div className="field-type-grid">
          {fieldTypes.map((t) => (
            <button key={t} onClick={() => addField(t)}>
              <Type size={16} />
              {fieldLabels[t]}
            </button>
          ))}
        </div>
      </Modal>
      <Confirm
        open={!!remove}
        onOpenChange={(v) => {
          if (!v) setRemove(null);
        }}
        title="Remove this question?"
        description="Existing participants keep their submitted answers. New participants will no longer see this field after you save."
        confirmLabel="Remove field"
        destructive
        onConfirm={() => {
          draft.update(
            'form',
            fields.filter((f) => f.id !== remove),
          );
          setSelected(fields.find((f) => f.id !== remove)?.id);
          setRemove(null);
        }}
      />
    </>
  );
}
