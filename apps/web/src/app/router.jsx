import { lazy, Suspense } from 'react';
import { createBrowserRouter, Link, Navigate, Outlet, useRouteError } from 'react-router-dom';
import Workspace, { Brand } from '../layouts/workspace';
import { Skeleton } from '../components/common/feedback';
import { Button } from '../components/ui/button';
const AuthPage = lazy(() => import('../features/auth/auth-page'));
const DashboardPage = lazy(() => import('../features/dashboard/dashboard-page'));
const EventsPage = lazy(() => import('../features/events/events-page'));
const CreateEventPage = lazy(() => import('../features/events/create-event-page'));
const EventWorkspace = lazy(() => import('../features/events/event-workspace'));
const EventOverview = lazy(() => import('../features/events/event-overview'));
const EventDetails = lazy(() => import('../features/events/event-details'));
const EventSettings = lazy(() => import('../features/events/event-settings'));
const LandingBuilderPage = lazy(() => import('../features/landing-builder/landing-builder-page'));
const FormBuilderPage = lazy(() => import('../features/form-builder/form-builder-page'));
const TicketsPage = lazy(() => import('../features/tickets/tickets-page'));
const ParticipantsPage = lazy(() => import('../features/participants/participants-page'));
const SettingsPage = lazy(() => import('../features/organizations/settings-page'));
const PublicEventPage = lazy(() => import('../features/public-events/public-event-page'));
const TicketPage = lazy(() => import('../features/public-events/ticket-page'));
const AdminPage = lazy(() => import('../features/admin/admin-page'));
function Root() {
  return (
    <Suspense
      fallback={
        <div className="route-loading">
          <Skeleton rows={5} />
        </div>
      }
    >
      <Outlet />
    </Suspense>
  );
}
function MissingPage() {
  return (
    <main className="public-error">
      <Brand />
      <span className="small-kicker">A LITTLE OFF THE BEATEN PATH</span>
      <h1>This page isn’t on the guest list.</h1>
      <p>The link may be incorrect, or the page may have moved.</p>
      <Button asChild>
        <Link to="/app">Back to your workspace</Link>
      </Button>
    </main>
  );
}
function RouteError() {
  const error = useRouteError();
  return (
    <main className="public-error">
      <Brand />
      <h1>We hit a little snag.</h1>
      <p>{error instanceof Error ? error.message : 'Please reload the page and try again.'}</p>
      <Button onClick={() => window.location.reload()}>Reload page</Button>
    </main>
  );
}
export const router = createBrowserRouter([
  {
    element: <Root />,
    errorElement: <RouteError />,
    children: [
      { path: '/', element: <Navigate to="/app" replace /> },
      { path: '/login', element: <AuthPage /> },
      { path: '/signup', element: <AuthPage signup /> },
      { path: '/admin/*', element: <AdminPage /> },
      { path: '/event/:slug', element: <PublicEventPage /> },
      { path: '/ticket/:token', element: <TicketPage /> },
      { path: '/app/preview/:eventId', element: <PublicEventPage preview /> },
      {
        path: '/app',
        element: <Workspace />,
        children: [
          { index: true, element: <DashboardPage /> },
          { path: 'settings', element: <SettingsPage /> },
          { path: 'events', element: <EventsPage /> },
          { path: 'events/new', element: <CreateEventPage /> },
          {
            path: 'events/:eventId',
            element: <EventWorkspace />,
            children: [
              { index: true, element: <EventOverview /> },
              { path: 'details', element: <EventDetails /> },
              { path: 'landing', element: <LandingBuilderPage /> },
              { path: 'form', element: <FormBuilderPage /> },
              { path: 'tickets', element: <TicketsPage /> },
              { path: 'participants', element: <ParticipantsPage /> },
              { path: 'settings', element: <EventSettings /> },
            ],
          },
        ],
      },
      { path: '*', element: <MissingPage /> },
    ],
  },
]);
