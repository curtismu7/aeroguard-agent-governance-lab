import { ThemeSwitch } from "./Consumer.jsx";

// MOCK (mock/clean-first): the airline's own website with the ONE agent docked as a corner panel. Every button here sends a prompt that exists
// in this vertical's What to type list (a missing one is not shown), so nothing on the page is decoration. Expand opens the full-page agent;
// Show details opens today's agent + evidence view on the same conversation.

const OFFERS = [
  { id: "den", from: "ORD", to: "DEN", city: "Chicago to Denver", cabin: "Business", price: "$380", prompt: "book a business seat to Denver for $380" },
  { id: "yyz", from: "ORD", to: "YYZ", city: "Chicago to Toronto", cabin: "Business", price: "$380", prompt: "book a business seat to Toronto for $380" },
];
const TRIPS = "show my upcoming trips";
const STATUS = "what is the status of my flight to Denver";

function Icon({ d, size = 16 }) {
  return <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
}
const EXPAND = "M9.5 2.5h4v4M13.5 2.5L9 7M6.5 13.5h-4v-4M2.5 13.5L7 9";
const CLOSE = "M4 4l8 8M12 4l-8 8";
const CHAT = "M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2z";
const DETAILS = "M2 3h12v10H2zM8 3v10M10.5 6h2M10.5 8.5h2";

export default function Site({ brand, user, prompts, busy, modeLabel, theme, onTheme, onAsk, onDetails, onExpand, open, onOpen, children }) {
  const has = (text) => prompts.some((p) => p.text === text);
  const first = String(user || "").split(/[.\s]/)[0];
  const name = first ? first[0].toUpperCase() + first.slice(1) : "";
  const initials = String(user || "").split(/[.\s]/).filter(Boolean).map((w) => w[0].toUpperCase()).slice(0, 2).join("");
  const ask = (text) => { if (!busy) onAsk(text); };
  return (
    <div className="site" data-testid="site">
      <header className="site-bar">
        <span className="site-brand"><span className="ca-logo" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 28 28"><path d="M8 16l12-6-4 10-2-4z" fill="currentColor" /></svg></span>{brand || "PingAir"}</span>
        <nav className="site-nav" aria-label="Site">
          {has(TRIPS) && <button type="button" onClick={() => ask(TRIPS)} disabled={busy}>My trips</button>}
          {has(STATUS) && <button type="button" onClick={() => ask(STATUS)} disabled={busy}>Flight status</button>}
        </nav>
        <span className="site-tools">
          {modeLabel && <span className="ca-mode" data-testid="site-mode">{modeLabel}</span>}
          <ThemeSwitch theme={theme} onTheme={onTheme} />
          <button type="button" className="ca-pill" onClick={onDetails} data-testid="site-show-details"><Icon d={DETAILS} />Show details</button>
          {initials && <span className="site-me" title={user}>{initials}</span>}
        </span>
      </header>

      <main className="site-main">
        <section className="site-hero">
          <h1>{name ? `Welcome back, ${name}` : "Fly with us"}</h1>
          <p>Book, change and track your flights, or ask the assistant to do it for you.</p>
          <button type="button" className="site-cta" onClick={onOpen} data-testid="site-open-assistant"><Icon d={CHAT} />Ask the assistant</button>
        </section>

        <section className="site-sec" aria-labelledby="offers-h">
          <h2 id="offers-h">Fares for you this week</h2>
          <ul className="site-offers">
            {OFFERS.filter((o) => has(o.prompt)).map((o) => (
              <li key={o.id} className="site-offer">
                <div className="site-route"><b>{o.from}</b><span aria-hidden="true">→</span><b>{o.to}</b></div>
                <div className="site-city">{o.city} · {o.cabin}</div>
                <div className="site-price">{o.price}</div>
                <button type="button" className="site-book" onClick={() => ask(o.prompt)} disabled={busy} data-testid={`site-book-${o.id}`}>Book with the assistant</button>
              </li>
            ))}
          </ul>
          <p className="site-fine">Mock fares, made up for this lab. The assistant books within your company's travel rules.</p>
        </section>

        {has(TRIPS) && (
          <section className="site-sec site-trips">
            <div><h2>Your next trip</h2><p>See your upcoming flights, or ask for a change.</p></div>
            <button type="button" className="ca-pill" onClick={() => ask(TRIPS)} disabled={busy}>Show my trips</button>
          </section>
        )}
      </main>

      {open ? (
        <aside className="site-panel" aria-label="Assistant" data-testid="site-panel">
          <div className="site-panel__bar">
            <span className="site-panel__title"><b>{brand ? `${brand.split(" ")[0]} assistant` : "Assistant"}</b><span>{name ? `Signed in as ${name}` : "Signed in"}</span></span>
            <button type="button" className="site-icon" aria-label="Expand the assistant to the full page" title="Expand" onClick={onExpand} data-testid="site-expand"><Icon d={EXPAND} /></button>
            <button type="button" className="site-icon" aria-label="Close the assistant" title="Close" onClick={() => onOpen(false)} data-testid="site-close"><Icon d={CLOSE} /></button>
          </div>
          <div className="site-panel__body">{children}</div>
        </aside>
      ) : (
        <button type="button" className="site-launcher" aria-label="Open the assistant" onClick={() => onOpen(true)} data-testid="site-launcher"><Icon d={CHAT} size={22} /></button>
      )}
    </div>
  );
}
