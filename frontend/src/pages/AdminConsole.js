import { useCallback, useEffect, useRef, useState } from "react";
import api from "../api/client";
import { errorMessage } from "../api/errors";
import Alert from "../components/Alert";
import { Badge, Button, Empty, PageHead, Panel, Table } from "../components/ui";
import { formatDay } from "../utils/dates";

/* ------------------------------------------------------------------ *
 * Small presentational helpers — charts are hand-rolled SVG so the
 * dashboard adds no charting dependency to the bundle.
 * ------------------------------------------------------------------ */

const DOT = { up: "bg-ok", degraded: "bg-[#C77700]", down: "bg-seal" };

const fmtDuration = (s) => {
  if (!s && s !== 0) return "—";
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${m}m`;
  return `${m}m ${Math.floor(s % 60)}s`;
};

const fmtTime = (t) => new Date(t * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

const COMPONENT = { database: "Database", storage: "File storage", llm: "AI model" };

const Dot = ({ status }) => <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${DOT[status] || "bg-edge"}`} />;

const Stat = ({ label, value, sub, tone = "", status }) => (
  <div className="min-w-0 rounded-xl bg-soft p-4">
    <p className="font-semibold text-mute">{label}</p>
    <p className={`mt-1 flex items-center gap-2 text-2xl font-extrabold tracking-tight ${tone}`}>
      {status && <Dot status={status} />}
      {value}
    </p>
    {sub && <p className="mt-0.5 truncate text-sm text-mute" title={sub}>{sub}</p>}
  </div>
);

/** Grouped bars: total requests with the error portion highlighted. */
const TrafficChart = ({ series }) => {
  const max = Math.max(1, ...series.map((p) => p.REQUESTS));
  const W = 720, H = 160, gap = 2;
  const bw = Math.max(1, W / series.length - gap);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Requests per bucket">
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <line key={f} x1="0" x2={W} y1={H - f * H} y2={H - f * H} stroke="#DCDCDF" strokeWidth="1" />
      ))}
      {series.map((p, i) => {
        const h = (p.REQUESTS / max) * (H - 8);
        const eh = (p.ERRORS / max) * (H - 8);
        const x = i * (bw + gap);
        return (
          <g key={p.T}>
            <rect x={x} y={H - h} width={bw} height={h} fill="#1733A6" rx="1">
              <title>{`${fmtTime(p.T)} · ${p.REQUESTS} req · ${p.ERRORS} errors · p95 ${p.P95_MS}ms`}</title>
            </rect>
            {p.ERRORS > 0 && <rect x={x} y={H - eh} width={bw} height={eh} fill="#E23D1F" rx="1" />}
          </g>
        );
      })}
    </svg>
  );
};

/** p95 latency over the same buckets. */
const LatencyChart = ({ series }) => {
  const max = Math.max(1, ...series.map((p) => p.P95_MS));
  const W = 720, H = 120;
  const pts = series.map((p, i) => {
    const x = (i / Math.max(1, series.length - 1)) * W;
    const y = H - (p.P95_MS / max) * (H - 10) - 4;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="p95 latency">
      <polyline points={pts.join(" ")} fill="none" stroke="#1733A6" strokeWidth="2" />
      <polyline points={`0,${H} ${pts.join(" ")} ${W},${H}`} fill="#1733A6" opacity="0.08" />
    </svg>
  );
};

/* ------------------------------------------------------------------ */

const AdminConsole = () => {
  const [health, setHealth] = useState(null);
  const [metrics, setMetrics] = useState(null);
  const [db, setDb] = useState(null);
  const [clients, setClients] = useState([]);
  const [error, setError] = useState(null);
  const [window_, setWindow_] = useState(900);
  const [auto, setAuto] = useState(true);
  const [loadedAt, setLoadedAt] = useState(null);
  const timer = useRef(null);

  const load = useCallback(async () => {
    try {
      const [h, m, d, c] = await Promise.allSettled([
        api.get("/admin/health"),
        api.get("/admin/metrics", { params: { WINDOW: window_ } }),
        api.get("/admin/database"),
        api.get("/admin/clients"),
      ]);
      if (h.status === "fulfilled") setHealth(h.value.data);
      if (m.status === "fulfilled") setMetrics(m.value.data);
      // A down database is a legitimate reading, not a page failure.
      setDb(d.status === "fulfilled" ? d.value.data : { STATUS: "down", description: errorMessage(d.reason) });
      if (c.status === "fulfilled") setClients(c.value.data.CLIENTS || []);
      setError(h.status === "rejected" ? errorMessage(h.reason) : null);
      setLoadedAt(new Date());
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [window_]);

  useEffect(() => {
    load();
    if (auto) {
      timer.current = setInterval(load, 15000);
      return () => clearInterval(timer.current);
    }
    return undefined;
  }, [load, auto]);

  const series = metrics?.SERIES || [];

  const endpointColumns = [
    { label: "Path", main: true, cell: (e) => <span className="break-all font-mono text-[15px] font-normal">{e.PATH}</span> },
    { label: "Calls", right: true, cell: (e) => e.COUNT },
    { label: "Errors", right: true, cell: (e) => <span className={e.ERRORS ? "font-bold text-bad" : ""}>{e.ERRORS}</span> },
    { label: "Average", right: true, cell: (e) => <span className="whitespace-nowrap">{e.AVG_MS} ms</span> },
  ];

  const clientColumns = [
    { label: "Name", main: true, cell: (c) => c.CLIENT_NAME || c.CLIENT_ID },
    { label: "Client ID", cell: (c) => <span className="break-all font-mono text-sm">{c.CLIENT_ID}</span> },
    { label: "Created", cell: (c) => formatDay(c.CREATED_ON) },
    { label: "Certificates", right: true, cell: (c) => c.CERTIFICATES },
    { label: "ID cards", right: true, cell: (c) => c.ID_CARDS },
    { label: "Templates", right: true, cell: (c) => c.TEMPLATES },
  ];

  return (
    <>
      <PageHead
        title="Console"
        action={
          <>
            <select
              aria-label="Time range"
              value={window_}
              onChange={(e) => setWindow_(Number(e.target.value))}
              className="min-h-[44px] rounded-md border border-edge bg-white px-3"
            >
              <option value={900}>Last 15 minutes</option>
              <option value={3600}>Last hour</option>
              <option value={21600}>Last 6 hours</option>
              <option value={86400}>Last 24 hours</option>
            </select>
            <label className="flex min-h-[44px] cursor-pointer items-center gap-2">
              <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} className="h-5 w-5 accent-brand" />
              Auto-refresh
            </label>
            <Button onClick={load}>Refresh</Button>
          </>
        }
      >
        Service health, traffic and database.
        {loadedAt && ` Updated ${loadedAt.toLocaleTimeString()}.`}
      </PageHead>

      {error && <Alert kind="error" title="Couldn't reach the API" onClose={() => setError(null)}>{error}</Alert>}

      <section aria-label="Health" className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Overall"
          status={health?.STATUS || "unknown"}
          value={<span className="capitalize">{health?.STATUS || "…"}</span>}
          sub={`API up ${fmtDuration(metrics?.UPTIME_SECONDS)}`}
        />
        {(health?.CHECKS || []).map((c) => (
          <Stat key={c.COMPONENT} label={COMPONENT[c.COMPONENT] || c.COMPONENT} status={c.STATUS} value={`${c.LATENCY_MS} ms`} sub={c.DETAIL || c.STATUS} />
        ))}
      </section>

      <section aria-label="Requests" className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Requests" value={metrics?.TOTAL_REQUESTS ?? "—"} sub="In this time range" />
        <Stat
          label="Error rate"
          value={metrics ? `${metrics.ERROR_RATE}%` : "—"}
          sub={`${metrics?.SERVER_ERROR_COUNT ?? 0} server errors`}
          tone={metrics?.ERROR_RATE > 5 ? "text-bad" : ""}
        />
        <Stat label="p95 latency" value={metrics ? `${metrics.P95_MS} ms` : "—"} sub={`p50 ${metrics?.P50_MS ?? "—"} ms`} />
        <Stat label="p99 latency" value={metrics ? `${metrics.P99_MS} ms` : "—"} />
      </section>

      <div className="mb-6 grid gap-6 xl:grid-cols-2">
        <Panel title="Traffic" note="Blue is requests, red is errors.">
          {series.length ? <TrafficChart series={series} /> : <p className="py-8 text-mute">No traffic yet.</p>}
        </Panel>
        <Panel title="Latency" note={`p95 over the same period.${series.length ? ` Peak ${Math.max(...series.map((p) => p.P95_MS))} ms.` : ""}`}>
          {series.length ? <LatencyChart series={series} /> : <p className="py-8 text-mute">No samples yet.</p>}
        </Panel>
      </div>

      <Panel title="Database" className="mb-6">
        <p className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-mute">
          <span className="flex items-center gap-2 break-all">
            <Dot status={db?.STATUS} />
            {db?.VERSION || db?.STATUS || "…"}
          </span>
          {db?.UPTIME_SECONDS != null && <span>Up {fmtDuration(db.UPTIME_SECONDS)}</span>}
          {db?.CONNECTIONS != null && <span>{db.CONNECTIONS} connections</span>}
          {db?.SCHEMA && <span className="font-mono text-sm">{db.SCHEMA}</span>}
        </p>
        {db?.STATUS === "down" ? (
          <p className="text-bad">{db.description}</p>
        ) : (
          <>
            {db && !db.MIGRATIONS_APPLIED && (
              <Alert kind="warning">
                Some tables are missing. Run the pending migrations in <span className="font-mono">db/migrations/</span>.
              </Alert>
            )}
            <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {(db?.TABLES || []).map((t) => (
                <li key={t.TABLE} className="flex flex-wrap items-center justify-between gap-x-3 rounded-md bg-white px-3 py-2">
                  <span className="break-all font-mono text-sm">{t.TABLE}</span>
                  <span className={`text-sm ${t.PRESENT ? "text-mute" : "font-bold text-bad"}`}>
                    {t.PRESENT ? `${t.ROWS} rows, ${t.SIZE_KB} KB` : "Missing"}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </Panel>

      <div className="mb-10 grid items-start gap-6 xl:grid-cols-2">
        <section className="min-w-0">
          <h2 className="mb-2 text-[22px] font-extrabold">Busiest endpoints</h2>
          {metrics?.ENDPOINTS?.length ? (
            <Table columns={endpointColumns} rows={metrics.ENDPOINTS} rowKey={(e) => e.PATH} />
          ) : (
            <p className="text-mute">No requests recorded yet.</p>
          )}
        </section>
        <section className="min-w-0">
          <h2 className="mb-2 text-[22px] font-extrabold">Incidents and errors</h2>
          {metrics?.INCIDENTS?.length > 0 && (
            <ul className="mb-3 border-t border-line">
              {metrics.INCIDENTS.map((i, n) => (
                <li key={n} className="flex flex-wrap items-center gap-x-3 border-b border-line py-2.5">
                  <Dot status={i.STATUS} />
                  <span className="text-mute">{fmtTime(i.T)}</span>
                  <span className="font-semibold capitalize">{i.COMPONENT} {i.STATUS}</span>
                  <span className="min-w-0 break-words text-mute">{i.DETAIL}</span>
                </li>
              ))}
            </ul>
          )}
          {metrics?.RECENT_ERRORS?.length ? (
            <ul className="border-t border-line">
              {metrics.RECENT_ERRORS.map((e, n) => (
                <li key={n} className="flex flex-wrap items-center gap-x-3 border-b border-line py-2.5">
                  <Badge tone="bad">{e.STATUS}</Badge>
                  <span className="text-mute">{fmtTime(e.T)}</span>
                  <span className="min-w-0 break-all font-mono text-[15px]">{e.METHOD} {e.PATH}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-mute">No errors in this time range.</p>
          )}
        </section>
      </div>

      <section>
        <h2 className="mb-2 text-[22px] font-extrabold">Registered clients</h2>
        {clients.length ? (
          <Table columns={clientColumns} rows={clients} rowKey={(c) => c.CLIENT_ID} />
        ) : (
          <Empty title="No clients registered yet" />
        )}
      </section>
    </>
  );
};

export default AdminConsole;
