import { useId } from 'react';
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
}) {
  const prefix = useId();
  const {
    register,
    handleSubmit,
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
                  {f.type === 'textarea' ? (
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
      <Button type="submit" disabled={disabled || pending} className="registration-submit">
        {pending ? <Pending>Reserving your place…</Pending> : buttonLabel}
      </Button>
      <small className="form-privacy">
        Your information is shared with the event organizer to manage your registration.
      </small>
    </form>
  );
}
