import FloatingDialog from "../floating-dialog/FloatingDialog";

// Presenter mode's teaching (the walkthrough bar, the talk-track notes for the step, the hop caption) in a non-modal floating window, never in the
// agent column or above the evidence (final UI standard criterion 26, "Teaching stays out of the demo's way"). Closing it leaves presenter mode.
export default function PresenterDialog({ open, onClose, children }) {
  if (!open) return null;
  return (
    <FloatingDialog isOpen noBackdrop onClose={onClose} title="Presenter walkthrough" ariaLabel="Presenter walkthrough" closeAriaLabel="Leave presenter mode"
      placement="right" className="presenter-window" defaultWidth={560} defaultHeight={null} minWidth={360} storageKey="aag.presenter" testId="presenter-dialog" footer={null}>
      <div className="presenter-dialog">{children}</div>
    </FloatingDialog>
  );
}
