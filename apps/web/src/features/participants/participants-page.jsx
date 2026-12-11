import { useState } from 'react';
import { useQuery, useMutation, keepPreviousData, useQueryClient } from '@tanstack/react-query';
import { Search, Download, Mail, Users, Eye } from 'lucide-react';
import { toast } from 'sonner';
import { useEventContext } from '../events/event-workspace';
import { api, queryString, downloadBlob } from '../../lib/api';
import { useDebounce } from '../../hooks/use-debounce';
import { Button } from '../../components/ui/button';
import { Modal } from '../../components/ui/dialog';
import {
  EmptyState,
  ErrorState,
  Pending,
  Skeleton,
  Status,
} from '../../components/common/feedback';
import { Pagination } from '../../components/common/pagination';
import { formatDate } from '../dashboard/dashboard-page';
export default function ParticipantsPage() {
  const { event, tickets } = useEventContext();
  const client = useQueryClient();
  const [filters, setFilters] = useState({
      search: '',
      ticketId: '',
      from: '',
      to: '',
      sort: 'newest',
      page: 1,
    }),
    [selected, setSelected] = useState(null),
    [exporting, setExporting] = useState(false),
    [downloading, setDownloading] = useState(null);
  const search = useDebounce(filters.search);
  const q = { ...filters, search, pageSize: 12 };
  const query = useQuery({
    queryKey: ['participants', event._id, q],
    queryFn: ({ signal }) => api(`/events/${event._id}/participants?${queryString(q)}`, { signal }),
    placeholderData: keepPreviousData,
  });
  const retry = useMutation({
    mutationFn: (id) => api(`/events/${event._id}/participants/${id}/email`, { method: 'POST' }),
    onSuccess: (r) => {
      toast[r.status === 'sent' ? 'success' : 'error'](
        r.status === 'sent'
          ? 'Confirmation email accepted for delivery'
          : 'Email delivery is still unavailable',
      );
      void client.invalidateQueries({ queryKey: ['participants', event._id] });
    },
    onError: (e) => toast.error(e.message),
  });
  function filter(key, value) {
    setFilters((f) => ({ ...f, [key]: value, page: key === 'page' ? value : 1 }));
  }
  async function exportCsv() {
    setExporting(true);
    try {
      const blob = await api(`/events/${event._id}/participants/export?${queryString(q)}`);
      downloadBlob(blob, `${event.slug}-participants.csv`);
      toast.success('Filtered participant export downloaded');
    } catch (e) {
      toast.error(e.message);
    } finally {
      setExporting(false);
    }
  }
  return (
    <>
      <div className="content-header">
        <div>
          <h2>Participants</h2>
          <p>
            {event.registered} registered · {Math.max(0, event.capacity - event.registered)} seats
            still available
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => void exportCsv()}
          disabled={exporting || !event.registered}
        >
          {exporting ? (
            <Pending>Exporting…</Pending>
          ) : (
            <>
              <Download size={16} />
              Export CSV
            </>
          )}
        </Button>
      </div>
      <section className="panel">
        <div className="participants-toolbar">
          <label className="search-input">
            <Search size={16} />
            <input
              type="search"
              aria-label="Search participants"
              placeholder="Search name, email or phone…"
              value={filters.search}
              onChange={(e) => filter('search', e.target.value)}
            />
          </label>
          <select
            aria-label="Filter by ticket category"
            value={filters.ticketId}
            onChange={(e) => filter('ticketId', e.target.value)}
          >
            <option value="">All ticket categories</option>
            {tickets.map((t) => (
              <option key={t._id} value={t._id}>
                {t.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Sort participants"
            value={filters.sort}
            onChange={(e) => filter('sort', e.target.value)}
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="name">Name A–Z</option>
          </select>
        </div>
        <div className="date-filter-row">
          <label>
            From{' '}
            <input
              type="date"
              value={filters.from}
              onChange={(e) => filter('from', e.target.value)}
              aria-label="Registration start date"
            />
          </label>
          <label>
            To{' '}
            <input
              type="date"
              value={filters.to}
              onChange={(e) => filter('to', e.target.value)}
              aria-label="Registration end date"
            />
          </label>
          <small className="muted">Registration dates · UTC</small>
          {(filters.from || filters.to || filters.search || filters.ticketId) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                setFilters({ search: '', ticketId: '', from: '', to: '', sort: 'newest', page: 1 })
              }
            >
              Clear filters
            </Button>
          )}
        </div>
        <div
          className={query.isFetching ? 'is-fetching participant-table' : 'participant-table'}
          aria-busy={query.isFetching}
        >
          {query.isPending ? (
            <Skeleton rows={6} />
          ) : query.isError ? (
            <ErrorState error={query.error} retry={() => void query.refetch()} />
          ) : (
            <>
              {query.data.items.length ? (
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Participant</th>
                        <th>Registration ID</th>
                        <th>Ticket</th>
                        <th>Registered</th>
                        <th>Email</th>
                        <th>
                          <span className="sr-only">Actions</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {query.data.items.map((r) => (
                        <tr key={r._id}>
                          <td>
                            <div className="person-cell">
                              <span className="person-avatar">{r.name.slice(0, 1)}</span>
                              <div>
                                <button className="table-link" onClick={() => setSelected(r)}>
                                  {r.name}
                                </button>
                                <small>{r.email}</small>
                                {r.phone && <small>{r.phone}</small>}
                              </div>
                            </div>
                          </td>
                          <td>
                            <code className="registration-code">{r.registrationId}</code>
                          </td>
                          <td>{r.ticketName}</td>
                          <td>{formatDate(r.createdAt)}</td>
                          <td>
                            <div className="row">
                              <Status value={r.emailStatus} />
                              {r.emailStatus === 'failed' && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`Retry confirmation for ${r.name}`}
                                  disabled={retry.isPending}
                                  onClick={() => retry.mutate(r._id)}
                                >
                                  <Mail size={15} />
                                </Button>
                              )}
                            </div>
                          </td>
                          <td>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`View ${r.name}`}
                              onClick={() => setSelected(r)}
                            >
                              <Eye size={16} />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState
                  search={!!(filters.search || filters.ticketId || filters.from || filters.to)}
                  title={
                    event.registered
                      ? 'No participants match these filters'
                      : 'The guest list starts with one person.'
                  }
                  text={
                    event.registered
                      ? 'Try another search or clear the filters.'
                      : 'Publish your event and share the link. Your participants will appear here.'
                  }
                />
              )}
              <Pagination pagination={query.data.pagination} onPage={(v) => filter('page', v)} />
            </>
          )}
        </div>
      </section>
      <div className="info-note">
        <Users size={18} />
        <p>
          Participant details reflect the form they submitted, even when your questions change
          later.
        </p>
      </div>
      <Modal
        open={!!selected}
        onOpenChange={(v) => {
          if (!v) setSelected(null);
        }}
        title={selected?.name || 'Participant'}
        description={selected?.registrationId}
      >
        {selected && (
          <>
            <div className="participant-summary">
              <Status value={selected.ticketName} />
              <span className="muted">Registered {formatDate(selected.createdAt)}</span>
            </div>
            <dl className="participant-detail-list">
              {selected.answers.map((answer) => (
                <div key={answer.id}>
                  <dt>{answer.label}</dt>
                  <dd>
                    {answer.type === 'file' && answer.value?.fileId ? (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={downloading === answer.value.fileId}
                        onClick={async () => {
                          setDownloading(answer.value.fileId);
                          try {
                            downloadBlob(
                              await api(
                                `/events/${event._id}/participants/${selected._id}/files/${answer.value.fileId}`,
                              ),
                              answer.value.name,
                            );
                          } catch (e) {
                            toast.error(e.message);
                          } finally {
                            setDownloading(null);
                          }
                        }}
                      >
                        {downloading === answer.value.fileId ? <Pending /> : <Download size={14} />}
                        {answer.value.name}
                      </Button>
                    ) : Array.isArray(answer.value) ? (
                      answer.value.join(', ')
                    ) : (
                      String(answer.value)
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </>
        )}
      </Modal>
    </>
  );
}
