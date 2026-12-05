import { useState } from "react";
import FloatingDialog from "../floating-dialog/FloatingDialog";
import StepDetailPanel from "./StepDetailPanel";
import { readPref, txt, writePref } from "../evidence/lanes";

// The detail box stays docked by default. Pop out floats it as a draggable, resizable window; Dock puts it back.
// The choice is remembered, and the panel's close still clears the current selection.
const FLOAT_KEY = "aag.stepdetail.floating";
const floatingPref = () => readPref(FLOAT_KEY, (v) => v === "1" || v === "0", "0") === "1";

export default function StepDetail({ hops = [], selected = null, onSelect, onClose, onFullScreen, fullScreen = false, fullScreenRef, hot }) {
  const [floating, setFloating] = useState(floatingPref);
  const set = (on) => { writePref(FLOAT_KEY, on ? "1" : "0"); setFloating(on); };
  const props = { hot };
  const hop = hops.find((x) => x.n === selected);
  if (!hop) return null;
  if (!floating) {
    return (
      <div className="lab-step-detail">
        {!fullScreen && <div className="lab-step-detail__actions"><button type="button" onClick={() => set(true)} aria-label="Pop out the step detail into its own window" data-testid="sdp-popout">Pop out</button></div>}
        <StepDetailPanel {...props} hops={hops} selected={selected} onSelect={onSelect} onClose={onClose}
          onFullScreen={onFullScreen} fullScreen={fullScreen} fullScreenRef={fullScreenRef} />
      </div>
    );
  }
  return (
    <>
      <p className="muted" data-testid="sdp-floating-note">The step detail is in its own window. <button type="button" className="signin__link" onClick={() => set(false)} data-testid="sdp-dock">Dock it here</button></p>
      <FloatingDialog isOpen noBackdrop onClose={() => set(false)} closeAriaLabel="Dock the step detail" title={`Step ${hop.n}: ${txt(hop.title)}`} ariaLabel="Step detail"
        placement="right" defaultWidth={760} defaultHeight={620} minWidth={420} minHeight={280} storageKey="aag.stepdetail" testId="step-detail-window" footer={null}>
        <StepDetailPanel {...props} hops={hops} selected={selected} onSelect={onSelect} onClose={onClose}
          headExtra={<button type="button" onClick={() => set(false)} aria-label="Dock the step detail under the sequence" data-testid="sdp-dock-button">Dock</button>} />
      </FloatingDialog>
    </>
  );
}
