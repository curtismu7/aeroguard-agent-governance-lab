import { loadChat, MAX_BYTES, MAX_TURNS, saveChat, slimTurn } from "./agent-run/chatResume.js";
import { replyOf } from "./chat.js";

// The shared chat stores shown text only. The lab remembers the context needed to make Mock reconstruction safe in
// its own bounded store, so no vendored kit change (and no hand-edit of a shared file) is needed.
const CONTEXT_KEY = "aag.chat.context.v2";
const VERTICALS = new Set(["airlines", "banking", "healthcare", "retail", "software", "education", "energy", "government", "insurance", "manufacturing", "travel"]);
// Live numeric ids and the shared store's restored-* ids differ. A small deterministic identity of the shared stored fields,
// qualified by its occurrence among identical turns, survives a reload and trimming. Context stays outside the chat store.
const identityOf = (t, occurrence) => {
  const s = JSON.stringify([t.said, t.status, t.ucId, t.text, t.outcome, t.interrupted, t.answeredHold]);
  let hash = 2166136261;
  for (let i = 0; i < s.length; i += 1) { hash ^= s.charCodeAt(i); hash = Math.imul(hash, 16777619); }
  return `${s.length.toString(36)}-${(hash >>> 0).toString(36)}-${occurrence.toString(36)}`;
};
// The shared store preserves order after trimming; equal content still needs a distinct occurrence key.

const identitiesOf = (turns) => {
  const seen = new Map();
  return turns.map((t) => {
    const id = identityOf(t, 0);
    const occurrence = (seen.get(id) || 0) + 1;
    seen.set(id, occurrence);
    return identityOf(t, occurrence);
  });
};
const verticalOf = (v) => VERTICALS.has(v) ? v : undefined;
const personaOf = (v) => v === "standard" || v === "premium" ? v : undefined;
const originOf = (v) => v === "mock" || v === "live" ? v : undefined;
export const contextOf = (t) => t.result?.ok ? t.vertical || t.result.body?.run?.vertical : t.vertical;
export const textOfTurn = (t) => {
  // Address the run, not only its server-authored reply: Mock and guided replies are derived from its hops and narration.
  const r = t.result?.ok ? replyOf(t.result.body?.run) : null;
  // Undefined preserves a restored turn's stored text; an empty string would erase it on the next reload.
  return r?.approval?.say || r?.approval?.body || r?.text || undefined;
};
export const stepsOfTurn = (t) => t.result?.ok ? t.result.body?.run?.hops || [] : t.steps || [];

export function rememberChatContext(turns) {
  // Apply exactly the shared store's turn and byte caps to (stored turn, context) pairs, then save the pairs atomically.
  const pairs = (Array.isArray(turns) ? turns : []).map((t) => ({ t, slim: slimTurn(t, textOfTurn) })).filter((p) => p.slim).slice(-MAX_TURNS);
  const bytesFor = (list) => JSON.stringify({ v: 1, turns: list.map((p) => p.slim) }).length;
  while (pairs.length && bytesFor(pairs) > MAX_BYTES) pairs.shift();
  const keys = identitiesOf(pairs.map((p) => p.slim));
  const entries = pairs.map(({ t }, i) => {
    const v = verticalOf(contextOf(t));
    const p = personaOf(t?.persona);
    const m = originOf(t?.originMode ?? t?.result?.body?.run?.mode);
    return { id: keys[i], ...(v ? { vertical: v } : {}), ...(v && p ? { persona: p } : {}), ...(m ? { originMode: m } : {}) };
  });
  try {
    if (entries.some((e) => e.vertical)) window.sessionStorage.setItem(CONTEXT_KEY, JSON.stringify(entries));
    else window.sessionStorage.removeItem(CONTEXT_KEY);
  } catch { /* a blocked store keeps this page working */ }
}

export function restoreChatContext() {
  let raw;
  try { raw = JSON.parse(window.sessionStorage.getItem(CONTEXT_KEY) || "[]"); } catch { return new Map(); }
  if (!Array.isArray(raw)) return new Map();
  return new Map(raw.slice(0, MAX_TURNS).flatMap((value) => {
    if (!value || typeof value !== "object" || Array.isArray(value) || typeof value.id !== "string" || !/^[a-z0-9-]{1,30}$/.test(value.id)) return [];
    const v = verticalOf(value.vertical);
    const m = originOf(value.originMode);
    return v ? [[value.id, { ...(personaOf(value.persona) ? { persona: value.persona } : {}), vertical: v, ...(m ? { originMode: m } : {}) }]] : [];
  }));
}

export function saveLabChat(labId, turns) {
  saveChat(labId, turns, textOfTurn);
  rememberChatContext(turns);
}

export function loadLabChat(labId) {
  const context = restoreChatContext();
  const restored = loadChat(labId);
  const keys = identitiesOf(restored.map((t) => slimTurn(t)));
  return restored.map((t, i) => {
    const c = context.get(keys[i]);
    return { ...t, ...(c?.persona ? { persona: c.persona } : {}), ...(c ? { vertical: c.vertical } : {}), ...(c?.originMode ? { originMode: c.originMode } : {}), ...(t.status === "refused" ? { refused: true } : {}) };
  });
}
