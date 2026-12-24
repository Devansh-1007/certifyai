import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api/client";
import { Rosette } from "../components/Brand";
import Icon from "../components/Icon";
import { Badge, Button, ButtonLink, Empty, Loading, Panel, actionCls, inputCls } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { DESIGN_IDEAS } from "../templates/ideas";

const CREATE = [
  ["/generate-certificate", "New certificate", "For one person", "certificate"],
  ["/bulk", "Bulk issue", "From a CSV or Excel file", "bulk"],
  ["/generate-id", "New ID card", "With a QR code", "id"],
];

const STATS = [
  ["certificates", "certificates", "/certificates"],
  ["ids", "ID cards", "/id-cards"],
  ["templates", "templates", "/templates"],
  ["batches", "batch jobs", "/batch-jobs"],
];

const CertificateImage = ({ cert }) => {
  const [src, setSrc] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let url;
    let active = true;
    api
      .get("/getCertificate", { params: { CERT_UID: cert.CERT_UID, EXTENSION: "img" }, responseType: "blob" })
      .then(({ data }) => {
        if (!active) return;
        url = URL.createObjectURL(data);
        setSrc(url);
      })
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [cert.CERT_UID]);

  return (
    <div className="grid aspect-[1600/1130] place-items-center overflow-hidden border border-line bg-soft">
      {src && (
        <img
          src={src}
          alt={`Certificate for ${cert.RECIPIENT_NAME}`}
          className={`h-full w-full object-contain ${cert.STATUS === "REVOKED" ? "opacity-50" : ""}`}
        />
      )}
      {failed && <span className="text-mute">No preview</span>}
    </div>
  );
};

const Dashboard = () => {
  const { user, org } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [certs, setCerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [prompt, setPrompt] = useState("");

  useEffect(() => {
    api.get("/stats").then(({ data }) => setStats(data.STATS)).catch(() => setStats(null));
    api
      .get("/myCertificates")
      .then(({ data }) => setCerts(data.CERTIFICATES || []))
      .catch(() => setCerts([]))
      .finally(() => setLoading(false));
  }, []);

  const design = (e) => {
    e.preventDefault();
    navigate("/designer", { state: { prompt } });
  };

  return (
    <>
      <h1 className="mb-5 text-3xl font-extrabold leading-tight tracking-tight sm:text-[34px]">
        Welcome back, {user?.FULL_NAME?.split(" ")[0] || org?.NAME}
      </h1>

      <section className="relative overflow-hidden rounded-xl bg-brand p-5 text-white sm:p-8">
        <Rosette className="-right-32 -top-48 w-[560px] max-w-none" />
        <h2 className="relative mb-5 text-2xl font-extrabold leading-tight">What are you issuing today?</h2>
        <div className="relative grid gap-3 md:grid-cols-3">
          {CREATE.map(([to, title, note, icon], i) => (
            <Link
              key={to}
              to={to}
              className={`flex min-h-[68px] items-center gap-3.5 rounded-lg px-4 py-2.5 ${
                i ? "bg-brand-dark/60 hover:bg-brand-dark" : "bg-white text-brand hover:bg-brand-tint"
              }`}
            >
              <Icon name={icon} size={26} />
              <span>
                <span className="block text-[17px] font-bold leading-tight">{title}</span>
                <span className={`block text-sm ${i ? "text-brand-tint" : "text-mute"}`}>{note}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap gap-x-8 gap-y-1 border-b border-line py-4">
        {STATS.map(([key, label, to]) => (
          <Link key={key} to={to} className="flex min-h-[44px] items-baseline gap-2 underline-offset-4 hover:underline">
            <span className="text-3xl font-extrabold tracking-tight">{stats ? stats[key] ?? 0 : "–"}</span>
            <span className="text-mute">{label}</span>
          </Link>
        ))}
      </div>

      <section className="pt-7">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-x-5">
          <h2 className="text-[22px] font-extrabold">Recent certificates</h2>
          {certs.length > 0 && <Link to="/certificates" className={actionCls()}>See all</Link>}
        </div>
        {loading ? (
          <Loading />
        ) : certs.length === 0 ? (
          <Empty title="No certificates yet" action={<ButtonLink to="/generate-certificate">Issue your first one</ButtonLink>}>
            Certificates you issue will show up here.
          </Empty>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {certs.slice(0, 3).map((c) => (
              <article key={c.CERT_UID} className="min-w-0">
                <CertificateImage cert={c} />
                <div className="mt-3 flex items-center justify-between gap-3">
                  <h3 className="truncate text-[17px] font-bold">{c.RECIPIENT_NAME}</h3>
                  <Badge tone={c.STATUS === "REVOKED" ? "bad" : "ok"}>{c.STATUS === "REVOKED" ? "Revoked" : "Valid"}</Badge>
                </div>
                <p className="truncate text-mute">{c.EVENT_NAME}</p>
                <a href={`/verify/${c.CERT_UID}`} target="_blank" rel="noreferrer" className={actionCls()}>
                  Verify page
                </a>
              </article>
            ))}
          </div>
        )}
      </section>

      <Panel title="Need a new design?" note="Describe it and the AI Designer will draw it." className="mt-8">
        <form onSubmit={design} className="flex flex-wrap gap-2.5">
          <input
            required
            aria-label="Describe your certificate"
            placeholder="Describe your certificate"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            className={`${inputCls} !w-auto min-w-0 flex-[1_1_240px]`}
          />
          <Button type="submit">Design it</Button>
        </form>
        <div className="mt-3 flex flex-wrap gap-2">
          {DESIGN_IDEAS.slice(0, 3).map((idea) => (
            <button
              key={idea}
              type="button"
              onClick={() => setPrompt(idea)}
              className="min-h-[44px] rounded-md border border-line bg-white px-3.5 py-1.5 text-left text-[15px] hover:border-edge"
            >
              {idea}
            </button>
          ))}
        </div>
      </Panel>
    </>
  );
};

export default Dashboard;
