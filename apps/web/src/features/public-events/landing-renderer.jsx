import {
  CalendarDays,
  MapPin,
  Clock3,
  Mail,
  Phone,
  Sparkles,
  Check,
  Pencil,
  Play,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useState } from 'react';
import { Modal } from '../../components/ui/dialog';
import { Button } from '../../components/ui/button';
import { Brand } from '../../layouts/workspace';
function readableAccent(color) {
  const rgb = [1, 3, 5]
    .map((i) => parseInt(color.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722 > 0.179 ? '#161521' : '#ffffff';
}
function eventDate(event) {
  return event.startsAt
    ? new Date(event.startsAt).toLocaleDateString('en-IN', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
        timeZone: event.timezone,
      })
    : 'Date to be announced';
}
function eventTime(event) {
  return event.startsAt
    ? new Date(event.startsAt).toLocaleTimeString('en-IN', {
        hour: 'numeric',
        minute: '2-digit',
        timeZone: event.timezone,
      })
    : 'Time to be announced';
}
export function LandingRenderer({ event, tickets = [], registration, selectedId, onSelect }) {
  const sections = event.landing.sections.filter((s) => s.enabled);
  const registrationId = sections.find((s) => s.type === 'registration')?.id;
  return (
    <div
      className={`public-landing template-${event.landing.template} font-${event.landing.font}`}
      style={{
        '--event-accent': event.landing.accent,
        '--event-accent-text': readableAccent(event.landing.accent),
      }}
    >
      <header className="landing-nav">
        <a href="#top" className="landing-organizer">
          {event.logo && <img src={event.logo} alt="" />}
          <strong>{event.organizerName || event.name}</strong>
        </a>
        <a href={`#section-${registrationId}`} className="landing-nav-cta">
          Reserve a place
        </a>
      </header>
      <div id="top" />
      {sections.map((s) => (
        <div key={s.id}>
          <section
            id={`section-${s.id}`}
            key={s.id}
            className={`landing-section landing-${s.type} ${selectedId === s.id ? 'selected-section' : ''}`}
            onClick={onSelect ? () => onSelect(s.id) : undefined}
          >
            {onSelect && (
              <button
                className="section-edit-button"
                aria-label={`Edit ${s.type} section`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect(s.id);
                }}
              >
                <Pencil size={13} />
                {s.type}
              </button>
            )}
            <SectionContent
              section={s}
              event={event}
              registrationId={registrationId}
              registration={registration}
              tickets={tickets}
            />
          </section>
          {s.type === 'hero' && <EventMedia event={event} />}
        </div>
      ))}
      <footer className="landing-footer">
        <div>
          <strong>{event.name}</strong>
          <span>{event.organizerName}</span>
        </div>
        <a href="/" aria-label="Eventora home">
          Made with <Brand />
        </a>
      </footer>
    </div>
  );
}
function EventMedia({ event }) {
  const [selected, setSelected] = useState(null);
  const gallery = event.gallery || [];
  if (!gallery.length && !event.videoUrl) return null;
  return (
    <div className="landing-media landing-inner">
      <div className="section-heading">
        <div>
          <span className="landing-kicker">A CLOSER LOOK</span>
          <h2>Experience the event</h2>
        </div>
        {event.videoUrl && (
          <a
            className="landing-video-link"
            href={event.videoUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Play size={17} />
            Watch the event film
          </a>
        )}
      </div>
      {!!gallery.length && (
        <div className="event-gallery">
          {gallery.map((item, index) => (
            <button
              key={index}
              type="button"
              aria-label={`View image: ${item.alt}`}
              onClick={() => setSelected(index)}
            >
              <img src={item.url} alt={item.alt} loading="lazy" />
              <span>{String(index + 1).padStart(2, '0')}</span>
            </button>
          ))}
        </div>
      )}
      <Modal
        open={selected !== null}
        onOpenChange={(value) => {
          if (!value) setSelected(null);
        }}
        title={gallery[selected]?.alt || 'Event image'}
        wide
      >
        {selected !== null && (
          <>
            <img
              className="lightbox-image"
              src={gallery[selected].url}
              alt={gallery[selected].alt}
            />
            <div className="row-between">
              <Button
                variant="outline"
                aria-label="Previous image"
                onClick={() => setSelected((selected + gallery.length - 1) % gallery.length)}
              >
                <ChevronLeft size={18} />
              </Button>
              <span>
                {selected + 1} / {gallery.length}
              </span>
              <Button
                variant="outline"
                aria-label="Next image"
                onClick={() => setSelected((selected + 1) % gallery.length)}
              >
                <ChevronRight size={18} />
              </Button>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}
function SectionContent({ section: s, event, registrationId, registration, tickets }) {
  switch (s.type) {
    case 'hero':
      return (
        <div className="hero-inner">
          <div className="hero-copy">
            <span className="hero-eyebrow">{s.eyebrow || event.category}</span>
            <h1>{s.title || event.name}</h1>
            <p>{s.subtitle}</p>
            <div className="hero-details">
              <span>
                <CalendarDays size={17} />
                {eventDate(event)}
              </span>
              <span>
                <MapPin size={17} />
                {event.mode === 'online' ? 'Online' : event.venue || 'Venue to be announced'}
              </span>
            </div>
            <a className="landing-button" href={`#section-${registrationId}`}>
              {s.buttonLabel || 'Reserve your place'}
            </a>
            <small>Free to attend. Made for connection.</small>
          </div>
          <div className="hero-visual">
            {s.image || event.banner ? (
              <img src={s.image || event.banner} alt={event.name} fetchPriority="high" />
            ) : (
              <div className="hero-abstract">
                <div className="abstract-ring ring-a" />
                <div className="abstract-ring ring-b" />
                <div className="abstract-ring ring-c" />
                <div className="abstract-star">
                  <Sparkles strokeWidth={1} size={100} />
                </div>
                <span>
                  A meeting
                  <br />
                  of minds.
                </span>
                <small>
                  {event.category.toUpperCase()} /{' '}
                  {event.startsAt ? new Date(event.startsAt).getFullYear() : 'COMING SOON'}
                </small>
              </div>
            )}
          </div>
        </div>
      );
    case 'about':
      return (
        <div className="landing-inner about-layout">
          <div>
            <span className="landing-kicker">THE IDEA BEHIND IT</span>
            <h2>{s.title}</h2>
          </div>
          <p className="preserve-lines">{s.body || event.description}</p>
        </div>
      );
    case 'highlights':
      return (
        <div className="landing-inner">
          <span className="landing-kicker">SOMETHING TO LOOK FORWARD TO</span>
          <h2>{s.title}</h2>
          <div className="highlights-grid">
            {s.items.map((item, i) => (
              <div key={i}>
                <span className="highlight-icon">
                  <Check size={20} />
                </span>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      );
    case 'schedule':
      return (
        <div className="landing-inner">
          <span className="landing-kicker">A DAY, WELL SPENT</span>
          <h2>{s.title}</h2>
          <div className="schedule-list">
            {s.items.map((item, i) => (
              <div key={i}>
                <span>
                  <Clock3 size={16} />
                  {item.time}
                </span>
                <div>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    case 'speakers':
      return (
        <div className="landing-inner">
          <span className="landing-kicker">PEOPLE WITH A PERSPECTIVE</span>
          <h2>{s.title}</h2>
          <div className="speaker-grid">
            {s.items.map((item, i) => (
              <div key={i}>
                {item.image ? (
                  <img src={item.image} alt={item.name} loading="lazy" />
                ) : (
                  <div className="speaker-placeholder">{item.name.slice(0, 1)}</div>
                )}
                <h3>{item.name}</h3>
                <p>{item.role}</p>
              </div>
            ))}
          </div>
        </div>
      );
    case 'sponsors':
      return (
        <div className="landing-inner">
          <span className="landing-kicker">BETTER, TOGETHER</span>
          <h2>{s.title}</h2>
          <div className="sponsor-grid">
            {s.items.map((item, i) => (
              <div key={i}>
                {item.image && <img src={item.image} alt="" loading="lazy" />}
                <strong>{item.name}</strong>
              </div>
            ))}
          </div>
        </div>
      );
    case 'venue':
      return (
        <div className="landing-inner venue-layout">
          <div>
            <span className="landing-kicker">FIND YOUR WAY HERE</span>
            <h2>{s.title}</h2>
            <p className="preserve-lines">
              <MapPin size={20} />
              {s.address || event.venue}
            </p>
          </div>
          {s.image && <img src={s.image} alt="Event venue" loading="lazy" />}
        </div>
      );
    case 'faq':
      return (
        <div className="landing-inner faq-layout">
          <div>
            <span className="landing-kicker">A FEW THINGS TO KNOW</span>
            <h2>{s.title}</h2>
          </div>
          <div>
            {s.items.map((item, i) => (
              <details key={i}>
                <summary>{item.question}</summary>
                <p className="preserve-lines">{item.answer}</p>
              </details>
            ))}
          </div>
        </div>
      );
    case 'contact':
      return (
        <div className="landing-inner">
          <span className="landing-kicker">LET’S TALK</span>
          <h2>{s.title}</h2>
          <div className="contact-links">
            {s.email && (
              <a href={`mailto:${s.email}`}>
                <Mail size={18} />
                {s.email}
              </a>
            )}
            {s.phone && (
              <a href={`tel:${s.phone.replace(/[^+\d]/g, '')}`}>
                <Phone size={18} />
                {s.phone}
              </a>
            )}
          </div>
        </div>
      );
    case 'registration':
      return (
        <div className="landing-inner registration-layout">
          <div>
            <span className="landing-kicker">THERE’S A PLACE FOR YOU</span>
            <h2>{s.title}</h2>
            <p>{s.description}</p>
            <div className="registration-facts">
              <span>
                <CalendarDays size={18} />
                {eventDate(event)}
              </span>
              <span>
                <Clock3 size={18} />
                {eventTime(event)} · {event.timezone}
              </span>
              <span>
                <MapPin size={18} />
                {event.venue || 'Details to follow'}
              </span>
            </div>
          </div>
          <div className="registration-box">
            {registration || (
              <>
                <h3>Reserve your place</h3>
                <p>Choose your ticket and join the gathering.</p>
                <div className="preview-ticket-list">
                  {tickets.length ? (
                    tickets.map((t) => (
                      <div key={t._id}>
                        <strong>{t.name}</strong>
                        <span>Free · {t.capacity - t.registered} seats left</span>
                      </div>
                    ))
                  ) : (
                    <div>
                      <strong>Your ticket categories</strong>
                      <span>Add tickets in event management</span>
                    </div>
                  )}
                </div>
                <div className="form-preview-placeholder">
                  Your registration form appears here.
                  <br />
                  Configure it in the Registration form tab.
                </div>
              </>
            )}
          </div>
        </div>
      );
  }
}
