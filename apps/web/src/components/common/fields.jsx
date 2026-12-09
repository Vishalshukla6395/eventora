import { useId } from 'react';
import { Upload } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../lib/api';
import { toast } from 'sonner';
export function Field({ label, children, error, hint, required }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {required && <span className="required"> *</span>}
      </label>
      {children(id)}
      {hint && (
        <small className="muted" id={`${id}-hint`}>
          {hint}
        </small>
      )}
      {error && (
        <small className="field-error" role="alert">
          {error}
        </small>
      )}
    </div>
  );
}
export function TextField({
  label,
  value,
  onChange,
  multiline,
  type = 'text',
  hint,
  required,
  placeholder,
  min,
  max,
}) {
  return (
    <Field label={label} hint={hint} required={required}>
      {(id) =>
        multiline ? (
          <textarea
            id={id}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            rows={4}
            maxLength={8000}
            placeholder={placeholder}
            required={required}
          />
        ) : (
          <input
            id={id}
            type={type}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            required={required}
            min={min}
            max={max}
          />
        )
      }
    </Field>
  );
}
export function ImageField({ label, value, onChange }) {
  const [pending, setPending] = useState(false);
  const uploadId = useId();
  async function upload(file) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return toast.error('Choose an image under 5 MB');
    const body = new FormData();
    body.append('file', file);
    setPending(true);
    try {
      const result = await api('/media', { method: 'POST', body });
      onChange(result.url);
      toast.success('Image uploaded');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Upload failed');
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="image-field">
      <TextField label={label} value={value} onChange={onChange} placeholder="https://…" />
      {value && (
        <img src={value} alt={`${label} preview`} className="upload-preview" loading="lazy" />
      )}
      <label htmlFor={uploadId} className={`upload-button ${pending ? 'disabled' : ''}`}>
        <Upload size={16} />
        {pending ? 'Uploading…' : 'Upload image'}
        <input
          id={uploadId}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          disabled={pending}
          className="sr-only"
          onChange={(e) => {
            void upload(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </label>
      <small className="muted">JPEG, PNG or WebP · 5 MB max</small>
    </div>
  );
}
