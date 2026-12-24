import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import api from "../api/client";
import { confirmAction, errorMessage } from "../api/errors";
import Alert from "../components/Alert";
import Icon from "../components/Icon";
import TemplateArt from "../components/TemplateArt";
import { Button, Field, PageHead, Panel, actionCls } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import classic from "../templates/classicAchievement.json";
import { downloadFile } from "../utils/files";
import { formatIssueDate } from "../utils/dates";

const TODAY = new Date().toLocaleDateString("en-GB", {
  day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata",
});

const GenerateCertificate = () => {
  const { org } = useAuth();
  const { state } = useLocation();
  const [saved, setSaved] = useState([]);
  const [form, setForm] = useState({
    CERTIFICATE_NAME: "",
    TEMPLATE_NAME: state?.template || classic.name,
    EVENT_NAME: "",
    ISSUE_DATE: "",
    SIGNATORY_NAME: "",
    SIGNATORY_TITLE: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  useEffect(() => {
    api.get("/templates")
      .then(({ data }) => setSaved(data.TEMPLATES || []))
      .catch(() => setSaved([]));
  }, []);

  const templates = useMemo(
    () => [
      { TEMPLATE_NAME: classic.name, TEMPLATE: classic },
      ...saved.filter((t) => t.TEMPLATE_NAME !== classic.name),
    ],
    [saved]
  );
  const selected = templates.find((t) => t.TEMPLATE_NAME === form.TEMPLATE_NAME) || templates[0];

  const change = (k, v) => {
    setForm((f) => ({ ...f, [k]: v }));
    setResult(null);
  };
  const set = (k) => (e) => change(k, e.target.value);

  // Blank fields show what the server will print for them.
  const preview = {
    RECIPIENT_NAME: form.CERTIFICATE_NAME || "Recipient name",
    EVENT_NAME: form.EVENT_NAME || "Outstanding Achievement",
    ISSUE_DATE: formatIssueDate(form.ISSUE_DATE) || TODAY,
    SIGNATORY_NAME: form.SIGNATORY_NAME || org?.NAME,
    SIGNATORY_TITLE: form.SIGNATORY_TITLE || "Authorized Signatory",
  };

  const issue = async (reissue = false) => {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const { CERTIFICATE_NAME, ...rest } = form;
      delete rest.TEMPLATE_NAME;
      const DATA = Object.fromEntries(
        Object.entries({ ...rest, ISSUE_DATE: formatIssueDate(rest.ISSUE_DATE) }).filter(([, v]) => v)
      );
      const { data } = await api.post("/generateCertificate", {
        CERTIFICATE_NAME,
        TEMPLATE_NAME: selected.TEMPLATE_NAME,
        DATA,
        ...(reissue ? { REISSUE: true } : {}),
      });
      setResult(data.CERTIFICATE_DETAILS);
    } catch (err) {
      // 409 = same recipient + event + date already issued. Offer a re-issue
      // rather than silently returning the old certificate.
      if (err.response?.status === 409) {
        const again = await confirmAction({
          title: "Already issued",
          text: err.response.data?.description,
          button: "Issue another anyway",
        });
        if (again) return issue(true);
      } else {
        setError(errorMessage(err, "Couldn't issue the certificate."));
      }
    } finally {
      setBusy(false);
    }
  };

  const download = async (extension) => {
    try {
      await downloadFile("/getCertificate", `${result.CERTIFICATE_NAME}.${extension === "pdf" ? "pdf" : "png"}`, {
        CERT_UID: result.CERT_UID,
        EXTENSION: extension,
      });
    } catch {
      setError("The download failed. Try again from Certificates.");
    }
  };

  return (
    <>
      <PageHead title="New certificate" />
      {error && <Alert title="Something went wrong" onClose={() => setError(null)}>{error}</Alert>}
      <div className="grid items-start gap-9 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            issue(false);
          }}
          className="grid gap-5"
        >
          <fieldset className="min-w-0">
            <legend className="mb-1.5 font-semibold">Template</legend>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {templates.map((t) => (
                <label
                  key={t.TEMPLATE_NAME}
                  className={`cursor-pointer rounded-lg border-2 p-1.5 focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-seal ${
                    t === selected ? "border-brand" : "border-line hover:border-edge"
                  }`}
                >
                  <input
                    type="radio"
                    name="template"
                    className="sr-only"
                    checked={t === selected}
                    onChange={() => change("TEMPLATE_NAME", t.TEMPLATE_NAME)}
                  />
                  <span className="grid h-24 place-items-center overflow-hidden border border-line bg-soft">
                    <TemplateArt template={t.TEMPLATE} data={preview} className="max-h-24" />
                  </span>
                  <span className="block break-words px-0.5 pb-0.5 pt-1.5 text-[15px] font-semibold leading-tight">
                    {t.TEMPLATE_NAME}
                  </span>
                </label>
              ))}
              <Link
                to="/designer"
                className="grid min-h-[120px] place-content-center justify-items-center gap-1.5 rounded-lg border-2 border-dashed border-line p-2 text-center text-[15px] font-semibold text-brand hover:border-brand"
              >
                <Icon name="plus" size={24} />
                New design
              </Link>
            </div>
          </fieldset>
          <Field required label="Recipient name" value={form.CERTIFICATE_NAME} onChange={set("CERTIFICATE_NAME")} />
          <Field label="Event or reason" value={form.EVENT_NAME} onChange={set("EVENT_NAME")} />
          <Field label="Issue date" type="date" max="2100-12-31" hint="Today, if you leave it blank." value={form.ISSUE_DATE} onChange={set("ISSUE_DATE")} />
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Signed by" value={form.SIGNATORY_NAME} onChange={set("SIGNATORY_NAME")} />
            <Field label="Their title" value={form.SIGNATORY_TITLE} onChange={set("SIGNATORY_TITLE")} />
          </div>
          <Button type="submit" disabled={busy} className="min-h-[52px] text-[17px]">
            {busy ? "Issuing…" : "Issue certificate"}
          </Button>
        </form>

        <Panel title={result ? "Issued" : "Live preview"} className="xl:sticky xl:top-9">
          <div aria-live="polite">
            {result && (
              <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg bg-white px-4 py-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ok text-white">
                  <Icon name="check" size={22} />
                </span>
                <strong className="min-w-0 flex-1 break-words">Issued to {result.CERTIFICATE_NAME}</strong>
                <span className="flex gap-5">
                  <button type="button" onClick={() => download("img")} className={actionCls()}>PNG</button>
                  <button type="button" onClick={() => download("pdf")} className={actionCls()}>PDF</button>
                  <a href={`/verify/${result.CERT_UID}`} target="_blank" rel="noreferrer" className={actionCls()}>
                    Verify page
                  </a>
                </span>
              </div>
            )}
          </div>
          <div className="mx-auto max-w-3xl shadow-lg">
            {result?.BASE64 ? (
              <img src={`data:image/png;base64,${result.BASE64}`} alt={`Certificate for ${result.CERTIFICATE_NAME}`} className="block w-full" />
            ) : (
              <TemplateArt template={selected.TEMPLATE} data={preview} label={`Preview of the ${selected.TEMPLATE_NAME} certificate`} />
            )}
          </div>
          {!result && (
            <p className="mt-4 text-[15px] text-mute">
              The QR code here is a sample. The real one is added when you issue the certificate.
            </p>
          )}
        </Panel>
      </div>
    </>
  );
};

export default GenerateCertificate;
