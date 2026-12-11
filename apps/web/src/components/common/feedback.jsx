import { AlertCircle, CalendarDays, LoaderCircle, SearchX } from 'lucide-react';
import { Button } from '../ui/button';
export function Pending({ children = 'Saving…' }) {
  return (
    <>
      <LoaderCircle size={16} className="spin" />
      {children}
    </>
  );
}
export function ErrorState({ error, retry }) {
  return (
    <div className="error-state" role="alert">
      <AlertCircle size={22} />
      <div>
        <strong>We couldn’t complete that request</strong>
        <p>{error instanceof Error ? error.message : 'Please try again.'}</p>
      </div>
      {retry && (
        <Button variant="outline" onClick={retry}>
          Try again
        </Button>
      )}
    </div>
  );
}
export function EmptyState({ title, text, action, search = false }) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        {search ? <SearchX size={26} /> : <CalendarDays size={26} />}
      </span>
      <h3>{title}</h3>
      <p>{text}</p>
      {action}
    </div>
  );
}
export function Skeleton({ rows = 4 }) {
  return (
    <div className="skeleton-group" role="status" aria-label="Loading content">
      <div className="skeleton skeleton-heading" />
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skeleton skeleton-row" />
      ))}
      <span className="sr-only">Loading…</span>
    </div>
  );
}
export function Status({ value }) {
  return (
    <span className={`status status-${value.replaceAll(' ', '_')}`}>
      {value.replaceAll('_', ' ')}
    </span>
  );
}
