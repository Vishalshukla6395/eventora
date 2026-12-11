import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { answersSchema } from '@eventora/shared';
import { Button } from '../../components/ui/button';
import { Pending } from '../../components/common/feedback';
export function DynamicForm({
  fields,
  onSubmit,
  pending = false,
  disabled = false,
  buttonLabel = 'Confirm my registration',
  error,
  uploadFile,
}) {
  const prefix = useId();
  const [uploads, setUploads] = useState({});
  const uploading = Object.values(uploads).some((value) => value?.pending);
  const {
    register,
    handleSubmit,
    setValue,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(answersSchema(fields)),
    defaultValues: Object.fromEntries(
      fields.map((f) => [f.id, f.type === 'checkbox' ? [] : f.defaultValue || '']),
    ),
  });
  return (
    <form onSubmit={handleSubmit((values) => onSubmit(values))} className="dynamic-form" noValidate>
      <fieldset disabled={disabled || pending} className="form-fieldset">
        {fields.map((f) => {
          const id = `${prefix}-${f.id}`,
            error = errors[f.id]?.message;
          const attrs = {
            ...register(f.id),
            id,
            'aria-invalid': !!error,
            'aria-describedby': `${id}-help ${id}-error`,
          };
          const label = (
            <>
              {f.label}
              {f.required && <span className="required"> *</span>}
            </>
          );
          return (
            <div className="field" key={f.id}>
              {['radio', 'checkbox'].includes(f.type) ? (
                <fieldset className="options-field">
                  <legend>{label}</legend>
                  {f.options.map((o, i) => (
                    <label key={o} htmlFor={`${id}-${i}`}>
                      <input
                        type={f.type}
                        value={o}
                        {...register(f.id)}
                        id={`${id}-${i}`}
                        aria-invalid={!!error}
                      />
                      {o}
                    </label>
                  ))}
                </fieldset>
              ) : (
                <>
                  <label htmlFor={id}>{label}</label>
                  {f.type === 'file' ? (
                    <div className="registration-upload">
                      <input
                        id={id}
                        type="file"
                        accept={(
                          f.acceptedTypes || [
                            'application/pdf',
                            'image/jpeg',
                            'image/png',
                            'image/webp',
                          ]
                        ).join(',')}
                        aria-invalid={!!error}
                        aria-describedby={`${id}-help ${id}-error`}
                        disabled={uploads[f.id]?.pending}
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          setValue(f.id, '');
                          clearErrors(f.id);
                          if (!file) {
                            setUploads((value) => ({ ...value, [f.id]: null }));
                            return;
                          }
                          if (
                            file.size > (f.maxFileSizeMB || 5) * 1024 * 1024 ||
                            !(
                              f.acceptedTypes || [
                                'application/pdf',
                                'image/jpeg',
                                'image/png',
                                'image/webp',
                              ]
                            ).includes(file.type)
                          ) {
                            setError(f.id, {
                              message: `Choose an allowed file under ${f.maxFileSizeMB || 5} MB`,
                            });
                            return;
                          }
                          setUploads((value) => ({ ...value, [f.id]: { pending: true } }));
                          try {
                            const result = uploadFile
                              ? await uploadFile(f, file)
                              : { token: 'a'.repeat(64), name: `${file.name} (preview only)` };
                            setValue(f.id, result.token, { shouldValidate: true });
                            setUploads((value) => ({
                              ...value,
                              [f.id]: { name: result.name, pending: false },
                            }));
                          } catch (e) {
                            setUploads((value) => ({ ...value, [f.id]: null }));
                            setError(f.id, {
                              message: e.message || 'Upload failed. Choose the file again.',
                            });
                          }
                        }}
                      />
                      <small className="muted">
                        {(
                          f.acceptedTypes || [
                            'application/pdf',
                            'image/jpeg',
                            'image/png',
                            'image/webp',
                          ]
                        )
                          .map((type) => type.split('/')[1].toUpperCase())
                          .join(', ')}{' '}
                        · {f.maxFileSizeMB || 5} MB maximum
                      </small>
                      <span role="status">
                        {uploads[f.id]?.pending ? (
                          <Pending>Uploading securely…</Pending>
                        ) : (
                          uploads[f.id]?.name || ''
                        )}
                      </span>
                    </div>
                  ) : f.type === 'textarea' ? (
                    <textarea {...attrs} rows={4} placeholder={f.placeholder} />
                  ) : f.type === 'select' ? (
                    <select {...attrs}>
                      <option value="">{f.placeholder || 'Choose an option'}</option>
                      {f.options.map((o) => (
                        <option key={o}>{o}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      {...attrs}
                      type={f.type === 'phone' ? 'tel' : f.type}
                      placeholder={f.placeholder}
                      min={f.type === 'number' ? f.min : undefined}
                      max={f.type === 'number' ? f.max : undefined}
                    />
                  )}
                </>
              )}
              <small id={`${id}-help`} className="muted">
                {f.help}
              </small>
              <small id={`${id}-error`} className="field-error" role={error ? 'alert' : undefined}>
                {error}
              </small>
            </div>
          );
        })}
      </fieldset>
      {error && (
        <p className="inline-error" role="alert">
          {error}
        </p>
      )}
      <Button
        type="submit"
        disabled={disabled || pending || uploading}
        className="registration-submit"
      >
        {pending ? <Pending>Reserving your place…</Pending> : buttonLabel}
      </Button>
      <small className="form-privacy">
        Your information is shared with the event organizer to manage your registration.
      </small>
    </form>
  );
}
