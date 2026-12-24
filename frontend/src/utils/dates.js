const DAY = { day: "numeric", month: "short", year: "numeric" };

/** The database stores UTC ("2026-12-24 18:24:10"); show the viewer's own time. */
const parse = (value) => {
  if (!value || value === "None") return null;
  const d = new Date(value.slice(0, 19).replace(" ", "T") + "Z");
  return Number.isNaN(d.getTime()) ? null : d;
};

export const formatDay = (value) => parse(value)?.toLocaleDateString("en-GB", DAY) || "—";

export const formatDateTime = (value) =>
  parse(value)?.toLocaleString("en-GB", { ...DAY, hour: "2-digit", minute: "2-digit" }) || "—";

/**
 * Date inputs give ISO (yyyy-mm-dd); certificates read better as
 * "15 July 2026", so convert on submit and leave the field free-text-safe.
 */
export const formatIssueDate = (iso) => {
  if (!iso) return "";
  const d = new Date(iso + "T00:00:00");
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
};
