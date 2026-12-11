import { Field, ImageField, TextField } from '../../components/common/fields';
import { Button } from '../../components/ui/button';
import { Plus, Trash2 } from 'lucide-react';
export function localDateValue(value) {
  if (!value) return '';
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
export function isoDateValue(value) {
  return value ? new Date(value).toISOString() : '';
}
export function EventFields({ input, update, step }) {
  if (step === 0)
    return (
      <div className="form-stack">
        <TextField
          label="Event name"
          value={input.name}
          onChange={(v) => update('name', v)}
          placeholder="Give your gathering a great name"
          required
        />
        <TextField
          label="Description"
          value={input.description}
          onChange={(v) => update('description', v)}
          multiline
          placeholder="What will make this event worth being part of?"
        />
        <div className="form-grid">
          <Field label="Category">
            {(id) => (
              <select
                id={id}
                value={input.category}
                onChange={(e) => update('category', e.target.value)}
              >
                {['Conference', 'Workshop', 'Meetup', 'Community', 'Webinar', 'Other'].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Event format">
            {(id) => (
              <select id={id} value={input.mode} onChange={(e) => update('mode', e.target.value)}>
                <option value="offline">In person</option>
                <option value="online">Online</option>
              </select>
            )}
          </Field>
        </div>
        <TextField
          label={input.mode === 'online' ? 'Online meeting details' : 'Venue & address'}
          value={input.venue}
          onChange={(v) => update('venue', v)}
          placeholder={
            input.mode === 'online'
              ? 'Meeting link or joining instructions'
              : 'Venue name, street and city'
          }
        />
      </div>
    );
  if (step === 1)
    return (
      <div className="form-stack">
        <div className="form-grid">
          <TextField
            label="Starts at"
            type="datetime-local"
            value={localDateValue(input.startsAt)}
            onChange={(v) => update('startsAt', isoDateValue(v))}
          />
          <TextField
            label="Ends at"
            type="datetime-local"
            value={localDateValue(input.endsAt)}
            onChange={(v) => update('endsAt', isoDateValue(v))}
          />
        </div>
        <p className="field-hint">
          Enter times in your device’s timezone ({Intl.DateTimeFormat().resolvedOptions().timeZone}
          ). Times are stored in UTC and displayed in the event timezone.
        </p>
        <Field label="Display timezone">
          {(id) => (
            <select
              id={id}
              value={input.timezone}
              onChange={(e) => update('timezone', e.target.value)}
            >
              {[
                ...new Set([
                  input.timezone,
                  'Asia/Kolkata',
                  'UTC',
                  'Europe/London',
                  'America/New_York',
                  'America/Los_Angeles',
                  'Asia/Singapore',
                  'Australia/Sydney',
                ]),
              ].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          )}
        </Field>
        <TextField
          label="Organizer name"
          value={input.organizerName}
          onChange={(v) => update('organizerName', v)}
        />
        <div className="form-grid">
          <TextField
            label="Contact email"
            type="email"
            value={input.contactEmail}
            onChange={(v) => update('contactEmail', v)}
          />
          <TextField
            label="Contact phone"
            type="tel"
            value={input.contactPhone}
            onChange={(v) => update('contactPhone', v)}
          />
        </div>
      </div>
    );
  return (
    <div className="form-stack">
      <ImageField label="Event banner" value={input.banner} onChange={(v) => update('banner', v)} />
      <ImageField label="Event logo" value={input.logo} onChange={(v) => update('logo', v)} />
      <section className="gallery-editor" aria-label="Event gallery">
        <div className="row-between">
          <h3>Event gallery</h3>
          <span className="muted">{(input.gallery || []).length}/12 images</span>
        </div>
        {(input.gallery || []).map((item, index) => (
          <div className="gallery-editor-item" key={index}>
            <ImageField
              label={`Gallery image ${index + 1}`}
              value={item.url}
              onChange={(url) =>
                update(
                  'gallery',
                  input.gallery.map((value, i) => (i === index ? { ...value, url } : value)),
                )
              }
            />
            <TextField
              label={`Image ${index + 1} description`}
              value={item.alt}
              onChange={(alt) =>
                update(
                  'gallery',
                  input.gallery.map((value, i) => (i === index ? { ...value, alt } : value)),
                )
              }
              required
            />
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                update(
                  'gallery',
                  input.gallery.filter((_, i) => i !== index),
                )
              }
            >
              <Trash2 size={14} />
              Remove image {index + 1}
            </Button>
          </div>
        ))}
        <Button
          variant="outline"
          disabled={(input.gallery || []).length >= 12}
          onClick={() => update('gallery', [...(input.gallery || []), { url: '', alt: '' }])}
        >
          <Plus size={16} />
          Add gallery image
        </Button>
      </section>
      <TextField
        label="Promotional video link"
        value={input.videoUrl || ''}
        onChange={(value) => update('videoUrl', value)}
        placeholder="https://www.youtube.com/watch?v=…"
        hint="An HTTPS link. Visitors choose when to open it; no autoplay or tracking embed."
      />
      <TextField
        label="Overall event capacity"
        type="number"
        min={1}
        max={1000000}
        value={input.capacity}
        onChange={(v) => update('capacity', Number(v))}
        hint="The total limit across every ticket category. All tickets are free."
      />
    </div>
  );
}
