import { useId } from "react";
import { Link } from "react-router-dom";

const BUTTON =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md px-5 py-2 text-center font-bold transition disabled:cursor-not-allowed disabled:opacity-60";
const VARIANT = {
  primary: "bg-brand text-white hover:bg-brand-dark",
  outline: "border border-edge bg-white text-ink hover:bg-soft",
  light: "bg-white text-brand hover:bg-brand-tint",
  danger: "bg-seal-dark text-white hover:bg-bad",
};

export const Button = ({ variant = "primary", type = "button", className = "", ...props }) => (
  <button type={type} className={`${BUTTON} ${VARIANT[variant]} ${className}`} {...props} />
);

export const ButtonLink = ({ variant = "primary", className = "", ...props }) => (
  <Link className={`${BUTTON} ${VARIANT[variant]} ${className}`} {...props} />
);

const TONE = { brand: "text-brand", bad: "text-bad", ok: "text-ok" };
export const actionCls = (tone = "brand") =>
  `inline-flex min-h-[44px] items-center font-semibold underline-offset-4 hover:underline ${TONE[tone]}`;

export const TextButton = ({ tone, className = "", ...props }) => (
  <button type="button" className={`${actionCls(tone)} ${className}`} {...props} />
);

export const inputCls =
  "block min-h-[48px] w-full rounded-md border border-edge bg-white px-3.5 text-base text-ink placeholder:text-mute";

export const Field = ({ label, hint, as: Control = "input", className = "", children, ...props }) => {
  const id = useId();
  return (
    <div className={`min-w-0 ${className}`}>
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        {label}
        {!props.required && Control === "input" && <span className="font-normal text-mute"> (optional)</span>}
      </label>
      <Control id={id} className={inputCls} aria-describedby={hint ? `${id}-hint` : undefined} {...props}>
        {children}
      </Control>
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-mute">
          {hint}
        </p>
      )}
    </div>
  );
};

const BADGE = {
  ok: "bg-ok-tint text-ok",
  bad: "bg-bad-tint text-bad",
  warn: "bg-warn-tint text-warn",
  info: "bg-brand-tint text-brand",
  none: "bg-soft text-mute",
};

export const Badge = ({ tone = "none", className = "", ...props }) => (
  <span className={`inline-block whitespace-nowrap rounded px-2 py-0.5 text-sm font-semibold ${BADGE[tone]} ${className}`} {...props} />
);

export const PageHead = ({ title, children, action }) => (
  <div className="mb-7 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
    <div className="min-w-0">
      <h1 className="break-words text-3xl font-extrabold leading-tight tracking-tight sm:text-[34px]">{title}</h1>
      {children && <div className="mt-1.5 max-w-2xl text-mute">{children}</div>}
    </div>
    {action && <div className="flex flex-wrap gap-3">{action}</div>}
  </div>
);

export const Panel = ({ title, note, className = "", children }) => (
  <section className={`min-w-0 rounded-xl bg-soft p-4 sm:p-6 ${className}`}>
    {title && <h2 className="text-lg font-bold">{title}</h2>}
    {note && <p className="text-mute">{note}</p>}
    {(title || note) && <div className="h-4" />}
    {children}
  </section>
);

export const Loading = ({ children = "Loading…" }) => (
  <p role="status" className="animate-pulse py-6 text-mute">
    {children}
  </p>
);

export const Empty = ({ title, children, action }) => (
  <div className="rounded-xl bg-soft px-5 py-12 text-center">
    <p className="text-lg font-bold">{title}</p>
    {children && <p className="mx-auto mt-1 max-w-md text-mute">{children}</p>}
    {action && <div className="mt-5">{action}</div>}
  </div>
);

export const Search = ({ label, value, onChange }) => (
  <input
    type="search"
    aria-label={label}
    placeholder={label}
    value={value}
    onChange={(e) => onChange(e.target.value)}
    className={`${inputCls} mb-4 sm:max-w-sm`}
  />
);

/**
 * A table on wide screens, a list of labelled blocks on phones.
 * columns: [{ label, cell: (row, i) => node, main?, right? }]
 */
export const Table = ({ columns, rows, rowKey, rowClass }) => (
  <table className="block w-full lg:table">
    <thead className="hidden lg:table-header-group">
      <tr className="border-b-2 border-ink text-left">
        {columns.map((c) => (
          <th key={c.label} scope="col" className={`px-3 py-2.5 font-semibold first:pl-0 last:pr-0 ${c.right ? "text-right" : ""}`}>
            {c.label}
          </th>
        ))}
      </tr>
    </thead>
    <tbody className="block lg:table-row-group">
      {rows.map((row, i) => (
        <tr key={rowKey(row, i)} className={`block border-b border-line py-3 lg:table-row lg:py-0 ${rowClass?.(row, i) || ""}`}>
          {columns.map((c) => (
            <td
              key={c.label}
              className={`flex items-center justify-between gap-4 py-0.5 lg:table-cell lg:px-3 lg:py-2 lg:first:pl-0 lg:last:pr-0 ${
                c.main ? "text-lg font-bold lg:text-base" : ""
              } ${c.right ? "lg:text-right" : ""}`}
            >
              {!c.main && !c.actions && <span className="shrink-0 text-mute lg:hidden">{c.label}</span>}
              <span className="min-w-0 break-words">{c.cell(row, i)}</span>
            </td>
          ))}
        </tr>
      ))}
    </tbody>
  </table>
);
