import { useState } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Plus, Search, LayoutGrid, List } from 'lucide-react';
import { api, queryString } from '../../lib/api';
import { Button } from '../../components/ui/button';
import { EmptyState, ErrorState, Skeleton, Status } from '../../components/common/feedback';
import { Pagination } from '../../components/common/pagination';
import { useDebounce } from '../../hooks/use-debounce';
import { EventCard, formatDate } from '../dashboard/dashboard-page';
export default function EventsPage() {
  const [search, setSearch] = useState(''),
    [status, setStatus] = useState('all'),
    [page, setPage] = useState(1),
    [view, setView] = useState('grid');
  const debounced = useDebounce(search);
  const query = useQuery({
    queryKey: ['events', debounced, status, page],
    queryFn: ({ signal }) =>
      api(`/events?${queryString({ search: debounced, status, page })}`, { signal }),
    placeholderData: keepPreviousData,
  });
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="small-kicker">IDEAS MEET PEOPLE</span>
          <h1>Your events</h1>
          <p>From the first draft to the final goodbye.</p>
        </div>
        <Button asChild>
          <Link to="/app/events/new">
            <Plus size={17} />
            Create event
          </Link>
        </Button>
      </div>
      <div className="list-toolbar">
        <div className="filter-tabs" aria-label="Event status">
          {['all', 'published', 'draft', 'unpublished', 'cancelled'].map((s) => (
            <button
              key={s}
              onClick={() => {
                setStatus(s);
                setPage(1);
              }}
              className={s === status ? 'active' : ''}
              aria-pressed={s === status}
            >
              {s === 'all' ? 'All events' : s[0].toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>
        <div className="toolbar-controls">
          <label className="search-input">
            <Search size={16} />
            <input
              type="search"
              aria-label="Search events"
              placeholder="Search events…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </label>
          <div className="view-switch">
            <Button
              size="icon"
              variant={view === 'grid' ? 'outline' : 'ghost'}
              onClick={() => setView('grid')}
              aria-label="Grid view"
              aria-pressed={view === 'grid'}
            >
              <LayoutGrid size={17} />
            </Button>
            <Button
              size="icon"
              variant={view === 'list' ? 'outline' : 'ghost'}
              onClick={() => setView('list')}
              aria-label="List view"
              aria-pressed={view === 'list'}
            >
              <List size={17} />
            </Button>
          </div>
        </div>
      </div>
      <div className={query.isFetching ? 'is-fetching' : ''} aria-busy={query.isFetching}>
        {query.isPending ? (
          <Skeleton rows={5} />
        ) : query.isError ? (
          <ErrorState error={query.error} retry={() => void query.refetch()} />
        ) : (
          <>
            {query.data.items.length ? (
              view === 'grid' ? (
                <div className="event-grid events-full-grid">
                  {query.data.items.map((e) => (
                    <EventCard event={e} key={e._id} />
                  ))}
                </div>
              ) : (
                <div className="panel table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Event</th>
                        <th>Date</th>
                        <th>Status</th>
                        <th>Registrations</th>
                        <th>Seats left</th>
                      </tr>
                    </thead>
                    <tbody>
                      {query.data.items.map((e) => (
                        <tr key={e._id}>
                          <td>
                            <Link className="table-link" to={`/app/events/${e._id}`}>
                              {e.name}
                            </Link>
                            <small className="muted">{e.category}</small>
                          </td>
                          <td>{formatDate(e.startsAt)}</td>
                          <td>
                            <Status value={e.status} />
                          </td>
                          <td>{e.registered}</td>
                          <td>{e.capacity - e.registered}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : (
              <div className="panel">
                <EmptyState
                  search={!!search || status !== 'all'}
                  title={
                    search || status !== 'all'
                      ? 'No matching events'
                      : 'An empty calendar. A world of possibility.'
                  }
                  text={
                    search || status !== 'all'
                      ? 'Try another search or choose a different status.'
                      : 'Create your first event and start bringing people together.'
                  }
                  action={
                    <Button asChild variant="outline">
                      <Link to="/app/events/new">
                        <Plus size={16} />
                        Create event
                      </Link>
                    </Button>
                  }
                />
              </div>
            )}
            <Pagination pagination={query.data.pagination} onPage={setPage} />
          </>
        )}
      </div>
    </>
  );
}
