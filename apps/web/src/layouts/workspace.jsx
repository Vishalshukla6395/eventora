import { useState } from 'react';
import { Navigate, NavLink, Outlet, Link, useLocation } from 'react-router-dom';
import {
  CalendarDays,
  LayoutDashboard,
  Settings2,
  LogOut,
  Plus,
  Menu,
  X,
  HelpCircle,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../hooks/use-auth';
import { Button } from '../components/ui/button';
import { Modal } from '../components/ui/dialog';
import { Skeleton } from '../components/common/feedback';
import { toast } from 'sonner';
export function Brand({ light = false }) {
  return (
    <span className={`brand ${light ? 'brand-light' : ''}`}>
      <span className="brand-mark">e</span>eventora<span className="brand-dot">.</span>
    </span>
  );
}
export default function Workspace() {
  const { organization, loading, logout } = useAuth();
  const [menu, setMenu] = useState(false),
    [help, setHelp] = useState(false);
  const location = useLocation();
  if (loading)
    return (
      <main className="startup">
        <Brand />
        <Skeleton rows={4} />
      </main>
    );
  if (!organization) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return (
    <div className="workspace">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      {menu && (
        <button
          className="sidebar-scrim"
          aria-label="Close navigation"
          onClick={() => setMenu(false)}
        />
      )}
      <aside className={`sidebar ${menu ? 'is-open' : ''}`}>
        <div className="sidebar-brand">
          <Link to="/app">
            <Brand />
          </Link>
          <Button
            variant="ghost"
            size="icon"
            className="mobile-only"
            onClick={() => setMenu(false)}
            aria-label="Close menu"
          >
            <X size={20} />
          </Button>
        </div>
        <div className="workspace-switch">
          <span className="org-avatar">
            {organization.logo ? (
              <img src={organization.logo} alt="" />
            ) : (
              organization.name.slice(0, 1).toUpperCase()
            )}
          </span>
          <div>
            <strong>{organization.name}</strong>
            <small>Organization workspace</small>
          </div>
        </div>
        <Button asChild className="create-event">
          <Link to="/app/events/new" onClick={() => setMenu(false)}>
            <Plus size={17} />
            Create event
          </Link>
        </Button>
        <div className="nav-label">WORKSPACE</div>
        <nav aria-label="Main navigation">
          <NavLink end to="/app" onClick={() => setMenu(false)}>
            <LayoutDashboard size={18} />
            Overview
          </NavLink>
          <NavLink to="/app/events" onClick={() => setMenu(false)}>
            <CalendarDays size={18} />
            Events
          </NavLink>
          <NavLink to="/app/settings" onClick={() => setMenu(false)}>
            <Settings2 size={18} />
            Organization
          </NavLink>
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <Sparkles size={20} />
            <strong>Good things happen together.</strong>
            <p>Your next gathering starts with an idea.</p>
          </div>
          <button className="help-link" onClick={() => setHelp(true)}>
            <HelpCircle size={18} />A little help
          </button>
          <div className="profile">
            <div className="profile-avatar">{organization.name.slice(0, 1)}</div>
            <div>
              <strong>{organization.name}</strong>
              <small>{organization.email}</small>
            </div>
            <Button
              size="icon"
              variant="ghost"
              aria-label="Sign out"
              onClick={() => void logout().catch((e) => toast.error(e.message))}
            >
              <LogOut size={17} />
            </Button>
          </div>
        </div>
      </aside>
      <div className="workspace-main">
        <header className="topbar">
          <div className="row">
            <Button
              variant="ghost"
              size="icon"
              className="mobile-only"
              onClick={() => setMenu(true)}
              aria-label="Open navigation"
            >
              <Menu size={21} />
            </Button>
            <span className="topbar-label">Your workspace</span>
            <span className="topbar-divider">/</span>
            <span>
              {location.pathname.includes('/settings')
                ? 'Organization'
                : location.pathname.includes('/events')
                  ? 'Events'
                  : 'Overview'}
            </span>
          </div>
          <span className="topbar-note">Made for bringing people together</span>
        </header>
        <main id="main" className="main-content">
          <Outlet />
        </main>
        <footer className="workspace-footer">
          <span>© {new Date().getFullYear()} Eventora</span>
          <span>Thoughtful events. Lasting connections.</span>
        </footer>
      </div>
      <Modal
        open={help}
        onOpenChange={setHelp}
        title="From an idea to a full room"
        description="A quick guide to your first event."
      >
        <ol className="help-steps">
          <li>Create an event and add its time, venue and organizer details.</li>
          <li>Make the landing page your own. Add sections, change the theme and preview it.</li>
          <li>Choose the questions to ask, then create your free ticket categories.</li>
          <li>
            Publish and share the public link. Participants will appear in your event dashboard.
          </li>
        </ol>
        <Button variant="outline" asChild>
          <a href="/api/docs" target="_blank" rel="noreferrer">
            Open API documentation
          </a>
        </Button>
      </Modal>
    </div>
  );
}
