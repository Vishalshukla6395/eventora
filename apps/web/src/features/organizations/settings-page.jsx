import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Save, Building2 } from 'lucide-react';
import { toast } from 'sonner';
import { organizationSchema } from '@eventora/shared';
import { useAuth } from '../../hooks/use-auth';
import { api, jsonBody } from '../../lib/api';
import { Button } from '../../components/ui/button';
import { TextField, ImageField } from '../../components/common/fields';
import { Pending } from '../../components/common/feedback';
import { DirtyGuard } from '../../hooks/use-event-draft';
export default function SettingsPage() {
  const { organization, updateOrganization } = useAuth();
  const [values, setValues] = useState({
    name: organization.name,
    phone: organization.phone,
    logo: organization.logo,
    description: organization.description,
  });
  const [saved, setSaved] = useState(values);
  const [error, setError] = useState('');
  const dirty = JSON.stringify(saved) !== JSON.stringify(values);
  const mutation = useMutation({
    mutationFn: async () => {
      const result = organizationSchema.omit({ email: true, password: true }).safeParse(values);
      if (!result.success) throw new Error(result.error.issues.map((i) => i.message).join('. '));
      return api('/organizations/me', { method: 'PUT', body: jsonBody(result.data) });
    },
    onSuccess: (org) => {
      updateOrganization(org);
      setSaved(values);
      setError('');
      toast.success('Organization updated');
    },
    onError: (e) => setError(e.message),
  });
  return (
    <>
      <DirtyGuard dirty={dirty} />
      <div className="page-heading">
        <div>
          <span className="small-kicker">THE PEOPLE BEHIND THE EVENTS</span>
          <h1>Your organization</h1>
          <p>A little about the community you’re building.</p>
        </div>
      </div>
      <section className="panel organization-panel">
        <div className="panel-heading">
          <div className="row">
            <Building2 size={20} />
            <h2>Workspace profile</h2>
          </div>
        </div>
        <form
          className="panel-body form-stack"
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate();
          }}
        >
          <TextField
            label="Organization name"
            value={values.name}
            onChange={(name) => setValues({ ...values, name })}
            required
          />
          <div className="field">
            <label htmlFor="organization-email">Account email</label>
            <input id="organization-email" value={organization.email} disabled type="email" />
            <small className="muted">Your account email is used to sign in.</small>
          </div>
          <TextField
            label="Phone"
            type="tel"
            value={values.phone}
            onChange={(phone) => setValues({ ...values, phone })}
            required
          />
          <ImageField
            label="Organization logo"
            value={values.logo}
            onChange={(logo) => setValues({ ...values, logo })}
          />
          <TextField
            label="Description"
            value={values.description}
            onChange={(description) => setValues({ ...values, description })}
            multiline
          />
          {error && (
            <p className="inline-error" role="alert">
              {error}
            </p>
          )}
          <div>
            <Button type="submit" disabled={!dirty || mutation.isPending}>
              {mutation.isPending ? (
                <Pending />
              ) : (
                <>
                  <Save size={16} />
                  Save profile
                </>
              )}
            </Button>
          </div>
        </form>
      </section>
    </>
  );
}
