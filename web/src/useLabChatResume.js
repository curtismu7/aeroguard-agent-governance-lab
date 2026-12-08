import { useEffect, useLayoutEffect, useRef } from "react";
import { clearChat, saveChat } from "./agent-run/chatResume";
import { loadLabChat, rememberChatContext, textOfTurn } from "./resume.js";

// The shared resume lifecycle, plus the lab's separately stored, validated vertical/persona context. No shared file changes.
export default function useLabChatResume({ labId, turns, setTurns, mode, modeKnown, vertical, persona, catalog, rebuild, textOf, clearRef }) {
  const ref = useRef(turns); ref.current = turns;
  const ids = useRef(new Set());
  const rebuilt = useRef(false);
  useLayoutEffect(() => {
    if (ref.current.length) return;
    const restored = loadLabChat(labId);
    if (!restored.length) return;
    ids.current = new Set(restored.map((t) => t.id));
    setTurns(restored);
  }, [labId, setTurns]);
  useEffect(() => {
    saveChat(labId, ref.current, textOf || textOfTurn);
    rememberChatContext(ref.current);
  }, [turns, labId, textOf]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (clearRef) clearRef.current = clear;
    return () => { if (clearRef) clearRef.current = null; };
  }, [labId, clearRef]); // the shared kit calls this lab-owned clear from Start over
  useEffect(() => {
    if (catalog?.vertical !== vertical) return;
    if (rebuilt.current || !modeKnown || !rebuild) return;
    // A prompt submitted before catalog/mode arrival owns this conversation, not optional Mock reconstruction.
    rebuilt.current = true;
    // Once a restored conversation has been offered under any known mode it is never rebuilt after a mode change.
    // In particular, Real's shown text must not turn into an unsolicited Mock run when the visitor switches mode.
    const t = ref.current[ref.current.length - 1];
    if (!t || mode !== "mock") { rebuilt.current = true; return; }
    // An explicit new prompt cancels optional reconstruction. The restored turn keeps its original presentation and text.
    if (ref.current.some((turn) => turn.rebuildCancelled)) { rebuilt.current = true; return; }
    if (!ids.current.has(t.id) || !t.ucId || t.interrupted || t.answeredHold
      || ["note", "refused", "nomatch"].includes(t.status) || t.result || (typeof t.outcome === "string" && /HITL|REQUIRED|HOLD/i.test(t.outcome))) { rebuilt.current = true; return; }
    // Never guess a saved turn's origin, vertical or persona; an unknown legacy context remains a text-only conversation.
    if (t.originMode !== "mock" || t.vertical !== vertical || (t.persona && t.persona !== persona)) { rebuilt.current = true; return; }
    rebuild(t);
  }, [catalog, vertical, modeKnown, mode, rebuild, persona]);
  const clear = () => {
    try { window.sessionStorage.removeItem("aag.chat.context.v1"); window.sessionStorage.removeItem("aag.chat.context.v2"); } catch { /* optional context store */ }
    clearChat(labId);
  };
  return { clear };
}
