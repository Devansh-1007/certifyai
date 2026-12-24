const STYLES = {
  error: "bg-bad-tint text-bad",
  warning: "bg-warn-tint text-warn",
  info: "bg-brand-tint text-brand",
  success: "bg-ok-tint text-ok",
};

/** Inline, dismissible message — used where a modal would interrupt the flow. */
const Alert = ({ kind = "error", title, children, onClose }) => (
  <div role={kind === "error" ? "alert" : "status"} className={`mb-6 rounded-lg px-4 py-3 ${STYLES[kind]}`}>
    <div className="flex items-start justify-between gap-4">
      <div>
        {title && <p className="font-bold">{title}</p>}
        <div className="leading-relaxed">{children}</div>
      </div>
      {onClose && (
        <button type="button" aria-label="Dismiss" onClick={onClose} className="-my-2 -mr-2 grid h-11 w-11 shrink-0 place-items-center text-2xl leading-none">
          ×
        </button>
      )}
    </div>
  </div>
);

export default Alert;
