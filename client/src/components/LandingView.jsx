import { asset } from '../api.js';
import { formatDate } from './ui.jsx';

function SectionBody({ type, content = {} }) {
  const items = content.items || [];
  switch (type) {
    case 'schedule':
      return (
        <ul className="plain">
          {items.map((i, n) => <li key={n}><strong>{i.time}</strong> {i.title}<br /><span>{i.description}</span></li>)}
        </ul>
      );
    case 'speakers':
      return (
        <div className="grid">
          {items.map((i, n) => (
            <div key={n} className="tile">
              {i.photo && <img className="avatar" src={asset(i.photo)} alt={i.name} />}
              <strong>{i.name}</strong>
              <div>{i.role}</div>
              <p>{i.bio}</p>
            </div>
          ))}
        </div>
      );
    case 'sponsors':
      return (
        <div className="grid">
          {items.map((i, n) => {
            const inner = <>{i.logo && <img className="sponsor" src={asset(i.logo)} alt="" />}<strong>{i.name}</strong></>;
            return i.link
              ? <a key={n} className="tile" href={i.link} target="_blank" rel="noreferrer">{inner}</a>
              : <div key={n} className="tile">{inner}</div>;
          })}
        </div>
      );
    case 'faqs':
      return items.map((i, n) => <details key={n}><summary>{i.q}</summary><p>{i.a}</p></details>);
    case 'venue':
      return (
        <>
          <p className="pre">{content.text}</p>
          {content.mapUrl && <a href={content.mapUrl} target="_blank" rel="noreferrer">Open map</a>}
        </>
      );
    case 'contact':
      return <p className="pre">{[content.text, content.email, content.phone].filter(Boolean).join('\n')}</p>;
    default:
      return <p className="pre">{content.text}</p>;
  }
}

/** The event page itself. The builder preview and the public page both render this, so they always match. */
export default function LandingView({ event, children }) {
  const { landing } = event;
  const theme = landing.theme || {};
  return (
    <div
      className={`landing ${landing.template}`}
      style={{ '--primary': theme.primaryColor, background: theme.backgroundColor, fontFamily: theme.fontFamily }}
    >
      <header
        className="hero"
        style={event.bannerUrl ? { backgroundImage: `linear-gradient(#0008,#0008), url("${asset(event.bannerUrl)}")` } : undefined}
      >
        {event.logoUrl && <img className="avatar" src={asset(event.logoUrl)} alt="" />}
        <h1>{landing.heading || event.title}</h1>
        {landing.subheading && <p>{landing.subheading}</p>}
        <p>{formatDate(event.date)} · {event.startTime}–{event.endTime} · {event.mode === 'online' ? 'Online' : event.venue}</p>
        {event.organizerName && <p>Organized by {event.organizerName}</p>}
        {children && <a className="hero-cta" href="#register">Register now</a>}
      </header>
      <div className="landing-body">
        {landing.highlights?.length > 0 && (
          <ul className="highlights">{landing.highlights.map((h, n) => <li key={n}>{h}</li>)}</ul>
        )}
        {landing.sections.filter((s) => s.enabled).map((s, n) => (
          <section key={s._id || n}>
            <h2>{s.title}</h2>
            <SectionBody type={s.type} content={s.content} />
          </section>
        ))}
        {children}
      </div>
    </div>
  );
}
