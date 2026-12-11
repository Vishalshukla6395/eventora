import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import {
  ShieldCheck,
  Building2,
  CalendarDays,
  Users,
  Activity,
  LogOut,
  Search,
  ArrowUpRight,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema } from '@eventora/shared';
import { toast } from 'sonner';
import { adminApi, restoreAdmin, loginAdmin, logoutAdmin } from './admin-api';
import { Brand } from '../../layouts/workspace';
import { Button } from '../../components/ui/button';
import { Field, TextField } from '../../components/common/fields';
import { Modal } from '../../components/ui/dialog';
import {
  EmptyState,
  ErrorState,
  Pending,
  Skeleton,
  Status,
} from '../../components/common/feedback';
import { Pagination } from '../../components/common/pagination';
import { queryString } from '../../lib/api';
import { useDebounce } from '../../hooks/use-debounce';

const navigation = [
  ['', 'Overview', ShieldCheck],
  ['organizations', 'Organizations', Building2],
  ['events', 'Events', CalendarDays],
  ['audit', 'Audit trail', Activity],
];
export default function AdminPage() {
  const [admin, setAdmin] = useState(null),
    [loading, setLoading] = useState(true);
  const location = useLocation(),
    navigate = useNavigate(),
    client = useQueryClient();
  useEffect(() => {
    let active = true;
    const expired = () => {
      setAdmin(null);
      client.removeQueries({ queryKey: ['admin'] });
    };
    window.addEventListener('eventora:admin-session-expired', expired);
    restoreAdmin()
      .then((value) => {
        if (active) setAdmin(value);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      window.removeEventListener('eventora:admin-session-expired', expired);
    };
  }, [client]);
  if (loading)
    return (
      <main className="startup">
        <Brand />
        <Skeleton rows={5} />
      </main>
    );
  if (!admin)
    return (
      <AdminLogin
        onLogin={(value) => {
          setAdmin(value);
          navigate('/admin', { replace: true });
        }}
      />
    );
  const section = location.pathname.split('/')[2] || '';
  return (
    <div className="admin-layout">
      <a className="skip-link" href="#admin-main">
        Skip to content
      </a>
      <aside className="admin-sidebar">
        <Link to="/admin">
          <Brand />
        </Link>
        <div className="admin-workspace-label">
          <ShieldCheck size={18} />
          <div>
            <strong>Platform console</strong>
            <small>Administration</small>
          </div>
        </div>
        <nav aria-label="Platform navigation">
          {navigation.map(([path, label, Icon]) => (
            <NavLink key={path} end to={`/admin${path ? `/${path}` : ''}`}>
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="admin-profile">
          <strong>{admin.name}</strong>
          <span className="role-badge">{admin.role}</span>
          <small>{admin.email}</small>
          <Button
            variant="outline"
            onClick={async () => {
              try {
                await logoutAdmin();
                setAdmin(null);
                client.removeQueries({ queryKey: ['admin'] });
                navigate('/admin/login');
              } catch (e) {
                toast.error(e.message);
              }
            }}
          >
            <LogOut size={16} />
            Sign out
          </Button>
        </div>
      </aside>
      <main id="admin-main" className="admin-main">
        <header className="admin-topbar">
          <span>Eventora / Platform</span>
          <span className="admin-security">
            <ShieldCheck size={15} />
            {admin.role === 'auditor' ? 'Read-only access' : 'Privileged workspace'}
          </span>
        </header>
        {section === '' || section === 'login' ? (
          <AdminOverview />
        ) : ['organizations', 'events', 'audit'].includes(section) ? (
          <AdminCollection key={section} section={section} admin={admin} />
        ) : (
          <EmptyState title="Page not found" text="Choose a section from platform navigation." />
        )}
      </main>
    </div>
  );
}
function AdminLogin({ onLogin }) {
  const [error, setError] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(loginSchema) });
  return (
    <main className="admin-login">
      <Link to="/login">
        <Brand />
      </Link>
      <div className="admin-login-form">
        <div className="admin-emblem">
          <ShieldCheck size={28} />
        </div>
        <span className="small-kicker">PLATFORM ADMINISTRATION</span>
        <h1>Sign in to the console</h1>
        <p>Manage organizations and keep the event community safe.</p>
        <form
          className="form-stack"
          noValidate
          onSubmit={handleSubmit(async (values) => {
            setError('');
            try {
              onLogin(await loginAdmin(values));
            } catch (e) {
              setError(e.message);
            }
          })}
        >
          <Field label="Admin email" required error={errors.email?.message}>
            {(id) => <input id={id} type="email" autoComplete="username" {...register('email')} />}
          </Field>
          <Field label="Admin password" required error={errors.password?.message}>
            {(id) => (
              <input
                id={id}
                type="password"
                autoComplete="current-password"
                {...register('password')}
              />
            )}
          </Field>
          {error && (
            <p className="inline-error" role="alert">
              {error}
            </p>
          )}
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? <Pending>Signing in…</Pending> : 'Sign in to administration'}
          </Button>
        </form>
        <Link className="text-link" to="/login">
          Organization sign in <ArrowUpRight size={14} />
        </Link>
      </div>
      <small>Restricted to authorized platform staff.</small>
    </main>
  );
}
function AdminOverview() {
  const query = useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: ({ signal }) => adminApi('/overview', { signal }),
  });
  if (query.isPending) return <Skeleton rows={6} />;
  if (query.isError) return <ErrorState error={query.error} retry={() => query.refetch()} />;
  const data = query.data;
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="small-kicker">PLATFORM HEALTH</span>
          <h1>One view of the whole platform.</h1>
          <p>Organization activity, event moderation and registration volume.</p>
        </div>
      </div>
      <div className="metrics admin-metrics">
        {[
          ['Organizations', data.organizations, Building2],
          ['Events', data.events, CalendarDays],
          ['Registrations', data.registrations, Users],
        ].map(([label, count, Icon]) => (
          <div className="metric" key={label}>
            <div className="row-between">
              <span>{label}</span>
              <Icon size={18} />
            </div>
            <strong>{count.toLocaleString()}</strong>
          </div>
        ))}
      </div>
      <div className="admin-review-grid">
        <Link to="/admin/organizations" className="admin-review">
          <Building2 size={24} />
          <strong>{data.suspendedOrganizations} suspended organizations</strong>
          <p>Review workspace access and activation.</p>
          <span className="text-link">
            Manage organizations <ArrowUpRight size={16} />
          </span>
        </Link>
        <Link to="/admin/events" className="admin-review">
          <ShieldCheck size={24} />
          <strong>{data.takenDownEvents} events taken down</strong>
          <p>Review events and moderation decisions.</p>
          <span className="text-link">
            Review events <ArrowUpRight size={16} />
          </span>
        </Link>
      </div>
      <section className="admin-note">
        <Activity size={20} />
        <div>
          <h2>Accountability is built in</h2>
          <p>
            Every moderation change records the actor, reason and previous state in the audit trail.
          </p>
          <Link className="text-link" to="/admin/audit">
            Open audit trail
          </Link>
        </div>
      </section>
    </>
  );
}
function AdminCollection({ section, admin }) {
  const [search, setSearch] = useState(''),
    [page, setPage] = useState(1),
    [status, setStatus] = useState('all'),
    [selected, setSelected] = useState(null),
    [reason, setReason] = useState(''),
    [pending, setPending] = useState(false),
    [error, setError] = useState('');
  const term = useDebounce(search),
    client = useQueryClient();
  const isOrg = section === 'organizations',
    isAudit = section === 'audit';
  const q = {
    page,
    pageSize: 12,
    search: term,
    ...(isAudit ? {} : isOrg ? { status } : { moderationStatus: status }),
  };
  const query = useQuery({
    queryKey: ['admin', section, q],
    queryFn: ({ signal }) => adminApi(`/${section}?${queryString(q)}`, { signal }),
    placeholderData: keepPreviousData,
  });
  const canEdit = isOrg ? admin.role === 'owner' : ['owner', 'moderator'].includes(admin.role);
  const title = isOrg ? 'Organizations' : isAudit ? 'Audit trail' : 'Events';
  async function confirm(event) {
    event.preventDefault();
    setPending(true);
    setError('');
    try {
      await adminApi(`/${section}/${selected._id}/${isOrg ? 'status' : 'moderation'}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: isOrg
            ? selected.status === 'suspended'
              ? 'active'
              : 'suspended'
            : selected.moderationStatus === 'taken_down'
              ? 'clear'
              : 'taken_down',
          reason,
        }),
      });
      setSelected(null);
      await client.invalidateQueries({ queryKey: ['admin'] });
      toast.success('Decision recorded');
    } catch (e) {
      setError(e.message);
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="small-kicker">PLATFORM / {title.toUpperCase()}</span>
          <h1>{title}</h1>
          <p>
            {isOrg
              ? 'Control workspace access across the platform.'
              : isAudit
                ? 'A record of platform decisions and their reasons.'
                : 'Review published and draft events across every organization.'}
          </p>
        </div>
        {query.data && <span className="result-count">{query.data.pagination.total} records</span>}
      </div>
      {!isAudit && (
        <div className="admin-filters">
          <label className="search-field">
            <Search size={18} />
            <input
              type="search"
              aria-label={`Search ${title.toLowerCase()}`}
              placeholder={`Search ${title.toLowerCase()}…`}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </label>
          <select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">All statuses</option>
            {(isOrg ? ['active', 'suspended'] : ['clear', 'taken_down']).map((v) => (
              <option key={v} value={v}>
                {v.replaceAll('_', ' ')}
              </option>
            ))}
          </select>
        </div>
      )}
      <section className="panel admin-table" aria-label={title} aria-busy={query.isFetching}>
        {query.isPending ? (
          <Skeleton rows={7} />
        ) : query.isError ? (
          <ErrorState error={query.error} retry={() => query.refetch()} />
        ) : !query.data.items.length ? (
          <EmptyState
            title={`No ${title.toLowerCase()} found`}
            text={
              isAudit
                ? 'Moderation decisions will appear here.'
                : 'Try another search or status filter.'
            }
          />
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  {(isAudit
                    ? ['Decision', 'Administrator', 'Reason', 'Change', 'Date']
                    : isOrg
                      ? ['Organization', 'Contact', 'Status', 'Created', 'Actions']
                      : ['Event', 'Organization', 'Visibility', 'Moderation', 'Actions']
                  ).map((label) => (
                    <th key={label}>{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {query.data.items.map((row) => (
                  <tr key={row._id}>
                    {isAudit ? (
                      <>
                        <td>
                          <strong>
                            {row.action === 'event.moderation'
                              ? 'Event moderation'
                              : 'Organization access'}
                          </strong>
                          <small className="audit-target">{row.targetId}</small>
                        </td>
                        <td>{row.actorName}</td>
                        <td className="audit-reason">{row.reason}</td>
                        <td>
                          {row.before} → {row.after}
                        </td>
                        <td>{new Date(row.createdAt).toLocaleString()}</td>
                      </>
                    ) : (
                      <>
                        <td>
                          <strong>{row.name}</strong>
                          {!isOrg && <small className="audit-target">/event/{row.slug}</small>}
                        </td>
                        <td>
                          {isOrg
                            ? row.email
                            : row.organizationId?.name || 'Organization unavailable'}
                        </td>
                        <td>
                          <Status value={isOrg ? row.status || 'active' : row.status} />
                        </td>
                        <td>
                          {isOrg ? (
                            new Date(row.createdAt).toLocaleDateString()
                          ) : (
                            <Status
                              value={row.moderationStatus === 'taken_down' ? 'taken down' : 'clear'}
                            />
                          )}
                        </td>
                        <td>
                          {canEdit ? (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setSelected(row);
                                setReason('');
                                setError('');
                              }}
                            >
                              {isOrg
                                ? row.status === 'suspended'
                                  ? 'Activate'
                                  : 'Suspend'
                                : row.moderationStatus === 'taken_down'
                                  ? 'Restore'
                                  : 'Take down'}
                            </Button>
                          ) : (
                            <span className="muted">Read only</span>
                          )}
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {query.data && <Pagination pagination={query.data.pagination} onPage={setPage} />}
      </section>
      <Modal
        open={!!selected}
        onOpenChange={(value) => {
          if (!value && !pending) setSelected(null);
        }}
        title={isOrg ? 'Change organization access' : 'Record moderation decision'}
        description={selected?.name}
      >
        {selected && (
          <form className="form-stack" onSubmit={confirm}>
            <p>
              {isOrg
                ? selected.status === 'suspended'
                  ? 'Activation restores workspace and public event access. The organization must sign in again.'
                  : 'Suspension signs out this organization and hides its public events. Registrations and files are retained.'
                : selected.moderationStatus === 'taken_down'
                  ? 'Restoring removes the platform restriction. The organizer’s publishing state is preserved.'
                  : 'Taking down hides this event and stops new registrations. Existing participant records are retained.'}
            </p>
            <TextField
              label="Reason for decision"
              value={reason}
              onChange={setReason}
              multiline
              required
              hint="10–1000 characters. This will be recorded in the audit trail."
            />
            {error && (
              <p role="alert" className="inline-error">
                {error}
              </p>
            )}
            <Button
              type="submit"
              disabled={pending || reason.trim().length < 10 || reason.length > 1000}
            >
              {pending ? <Pending>Saving decision…</Pending> : 'Confirm decision'}
            </Button>
          </form>
        )}
      </Modal>
    </>
  );
}
