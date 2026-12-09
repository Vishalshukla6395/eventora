import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Check, CalendarDays, Users, PanelsTopLeft } from 'lucide-react';
import { loginSchema, organizationSchema } from '@eventora/shared';
import { useAuth } from '../../hooks/use-auth';
import { Brand } from '../../layouts/workspace';
import { Button } from '../../components/ui/button';
import { Pending } from '../../components/common/feedback';
import { Field } from '../../components/common/fields';
export default function AuthPage({ signup = false }) {
  const { organization, signIn } = useAuth();
  const navigate = useNavigate();
  const [show, setShow] = useState(false),
    [error, setError] = useState('');
  const schema = signup ? organizationSchema : loginSchema;
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: '', email: '', phone: '', password: '', logo: '', description: '' },
  });
  if (organization) return <Navigate to="/app" replace />;
  async function submit(values) {
    setError('');
    try {
      await signIn(signup ? 'signup' : 'login', values);
      navigate('/app');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to sign in');
    }
  }
  return (
    <div className="auth-layout">
      <section className="auth-story">
        <Link to="/">
          <Brand light />
        </Link>
        <div className="auth-story-content">
          <span className="eyebrow">A LITTLE PLANNING. A LOT OF POSSIBILITY.</span>
          <h1>
            Bring people.
            <br />
            Make moments.
          </h1>
          <p>A home for the events you imagine and the communities you bring together.</p>
          <div className="auth-art" aria-hidden="true">
            <div className="orbit orbit-one" />
            <div className="orbit orbit-two" />
            <div className="orbit orbit-three" />
            <div className="art-ticket">
              <span className="ticket-mini-label">YOU’RE INVITED</span>
              <strong>
                Something
                <br />
                great awaits.
              </strong>
              <div className="ticket-mini-bottom">
                <span>
                  ADMIT ONE
                  <br />
                  <b>Endless possibilities</b>
                </span>
                <SparkleArt />
              </div>
            </div>
            <div className="art-float">
              <Check size={16} />
              Your place is confirmed
            </div>
          </div>
          <div className="auth-benefits">
            <span>
              <CalendarDays size={17} />
              Your event, your way
            </span>
            <span>
              <PanelsTopLeft size={17} />
              Beautiful by default
            </span>
            <span>
              <Users size={17} />
              Built for connection
            </span>
          </div>
        </div>
        <small>Thoughtful events. Lasting connections.</small>
      </section>
      <section className="auth-form-panel">
        <div className="auth-mobile-brand">
          <Brand />
        </div>
        <div className="auth-form-wrap">
          <span className="small-kicker">
            {signup ? 'LET’S MAKE IT HAPPEN' : 'YOUR NEXT GREAT EVENT STARTS HERE'}
          </span>
          <h2>{signup ? 'Create your workspace' : 'Welcome back'}</h2>
          <p className="muted">
            {signup
              ? 'A space for your organization. A place for your people.'
              : 'Good to see you. Let’s bring your next idea to life.'}
          </p>
          <form onSubmit={handleSubmit(submit)} className="auth-form" noValidate>
            {signup && (
              <Field label="Organization name" error={errors.name?.message} required>
                {(id) => (
                  <input
                    id={id}
                    autoComplete="organization"
                    placeholder="e.g. The Creative Collective"
                    {...register('name')}
                    aria-invalid={!!errors.name}
                  />
                )}
              </Field>
            )}
            <Field label="Email address" error={errors.email?.message} required>
              {(id) => (
                <input
                  id={id}
                  type="email"
                  autoComplete="email"
                  placeholder="you@organization.com"
                  {...register('email')}
                  aria-invalid={!!errors.email}
                />
              )}
            </Field>
            {signup && (
              <Field label="Phone number" error={errors.phone?.message} required>
                {(id) => (
                  <input
                    id={id}
                    type="tel"
                    autoComplete="tel"
                    placeholder="+91 98765 43210"
                    {...register('phone')}
                  />
                )}
              </Field>
            )}
            <Field
              label="Password"
              error={errors.password?.message}
              hint={signup ? 'At least 10 characters. Make it unique.' : undefined}
              required
            >
              {(id) => (
                <div className="password-field">
                  <input
                    id={id}
                    type={show ? 'text' : 'password'}
                    autoComplete={signup ? 'new-password' : 'current-password'}
                    placeholder={signup ? 'Create a strong password' : 'Enter your password'}
                    {...register('password')}
                    aria-invalid={!!errors.password}
                  />
                  <button
                    type="button"
                    onClick={() => setShow(!show)}
                    aria-label={show ? 'Hide password' : 'Show password'}
                  >
                    {show ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              )}
            </Field>
            {signup && (
              <details className="optional-profile">
                <summary>
                  Add a logo & description <span className="muted">(optional)</span>
                </summary>
                <Field label="Logo URL" error={errors.logo?.message}>
                  {(id) => (
                    <input id={id} type="url" placeholder="https://…" {...register('logo')} />
                  )}
                </Field>
                <Field label="About your organization" error={errors.description?.message}>
                  {(id) => <textarea id={id} rows={2} {...register('description')} />}
                </Field>
                <small className="muted">
                  You can upload a logo from organization settings after signing up.
                </small>
              </details>
            )}
            {error && (
              <p className="inline-error" role="alert">
                {error}
              </p>
            )}
            <Button type="submit" disabled={isSubmitting} className="auth-submit">
              {isSubmitting ? (
                <Pending>{signup ? 'Creating workspace…' : 'Signing in…'}</Pending>
              ) : signup ? (
                'Create workspace'
              ) : (
                'Sign in to your workspace'
              )}
            </Button>
          </form>
          <div className="auth-switch">
            {signup ? 'Already have a workspace?' : 'New to Eventora?'}{' '}
            <Link to={signup ? '/login' : '/signup'}>
              {signup ? 'Sign in' : 'Create an account'}
            </Link>
          </div>
          <p className="auth-footnote">Free events. Meaningful connections. All in one place.</p>
        </div>
        <footer>Built with care, for people who bring people together.</footer>
      </section>
    </div>
  );
}
function SparkleArt() {
  return (
    <svg width="42" height="42" viewBox="0 0 42 42" fill="none" aria-hidden="true">
      <path
        d="M21 0c0 14-7 21-21 21 14 0 21 7 21 21 0-14 7-21 21-21C28 21 21 14 21 0Z"
        fill="currentColor"
      />
    </svg>
  );
}
