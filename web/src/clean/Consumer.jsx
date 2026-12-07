import { useEffect, useState } from "react";
import "./consumer.css";

// MOCK (branch mock/clean-first). ONE agent: the shared AgentColumn, skinned consumer-style by consumer.css (scoped under .ca). The clean view is that
// same column at full width with no evidence; "Show details" puts it beside today's evidence column, unchanged. Colours come from the lab's theme
// tokens, so light and dark follow the one theme setting both views share.

const darkNow = (theme) => theme === "dark" || (theme !== "light" && typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches);

// Light / dark for the consumer page. It sets the lab's own theme (the same state the details page's header uses), so the details page follows it.
export function ThemeSwitch({ theme, onTheme }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!mq) return undefined;
    const on = () => tick((n) => n + 1);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  const dark = darkNow(theme);
  return (
    <button type="button" className="ca-pill" role="switch" aria-checked={dark} onClick={() => onTheme(dark ? "light" : "dark")} data-testid="ca-theme">
      {dark ? (
        <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M13.5 9.5A5.5 5.5 0 016.5 2.5a5.5 5.5 0 107 7z" /></svg>
      ) : (
        <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="8" cy="8" r="3" /><path d="M8 1v1.5M8 13.5V15M1 8h1.5M13.5 8H15M3 3l1 1M12 12l1 1M3 13l1-1M12 4l1-1" /></svg>
      )}
      <span>Dark mode</span>
    </button>
  );
}

// The clean view's top bar: the brand, the mode, light/dark and the way into the details.
export function ConsumerBar({ brand, modeLabel, theme, onTheme, onDetails, onShrink }) {
  return (
    <header className="ca-bar">
      <span className="ca-brand">
        <span className="ca-logo" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 28 28"><path d="M8 16l12-6-4 10-2-4z" fill="currentColor" /></svg>
        </span>
        {brand || "Assistant"}
      </span>
      <span className="ca-bar__tools">
        {modeLabel && <span className="ca-mode" data-testid="ca-mode">{modeLabel}</span>}
        <ThemeSwitch theme={theme} onTheme={onTheme} />
        {onShrink && <button type="button" className="ca-pill" onClick={onShrink} data-testid="ca-back-to-site">Back to site</button>}
        <button type="button" className="ca-pill" onClick={onDetails} data-testid="ca-show-details">
          <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><rect x="1.5" y="2.5" width="13" height="11" rx="2" /><path d="M8 2.5v11M10.5 6h2M10.5 8.5h2" /></svg>
          Show details
        </button>
      </span>
    </header>
  );
}

// What the agent shows before the first message, in both views: a greeting and three suggestions that send.
export function ConsumerStarter({ user, prompts, onPick, busy }) {
  const first = String(user || "").split(/[.\s]/)[0];
  const name = first ? first[0].toUpperCase() + first.slice(1) : "";
  return (
    <div className="ca-hello" data-testid="ca-starter">
      <h2>{name ? `Hi ${name}, where are you headed?` : "Where are you headed?"}</h2>
      <p>I can book flights, check your trips and track flight status, within your company's travel rules.</p>
      <ul className="ca-chips">
        {prompts.slice(0, 3).map((p) => (
          <li key={p.uc}><button type="button" disabled={busy} onClick={() => onPick(p.text)} data-testid={`ca-chip-${p.uc}`}>{p.text}</button></li>
        ))}
      </ul>
    </div>
  );
}
