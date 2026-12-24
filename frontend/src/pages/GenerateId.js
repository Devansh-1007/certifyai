import { useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/client";
import { errorMessage } from "../api/errors";
import Alert from "../components/Alert";
import TemplateArt from "../components/TemplateArt";
import { Button, Field, PageHead, Panel, actionCls } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import idCard from "../templates/idCard.json";
import { downloadFile } from "../utils/files";

const TODAY = new Date().toLocaleDateString("en-GB", {
  day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata",
});

const GenerateId = () => {
  const { org } = useAuth();
  const [form, setForm] = useState({ ID_NAME: "", ORG_NAME: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const set = (k) => (e) => {
    setForm({ ...form, [k]: e.target.value });
    setResult(null);
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const { data } = await api.post("/generateId", form);
      if (!data.ID_DETAILS) throw new Error(data.description);
      setResult(data.ID_DETAILS);
    } catch (err) {
      setError(err.response || err.isAxiosError ? errorMessage(err) : err.message);
    } finally {
      setBusy(false);
    }
  };

  const download = async (extension) => {
    try {
      await downloadFile("/getId", `${result.ID_NAME}.${extension === "pdf" ? "pdf" : "png"}`, {
        ID_NAME: result.ID_NAME,
        EXTENSION: extension,
      });
    } catch {
      setError("The download failed. Try again from ID cards.");
    }
  };

  const issuer = org?.NAME;
  // The API returns an existing card without its image instead of a new one.
  const existing = result && !result.BASE64;

  return (
    <>
      <PageHead title="New ID card">One card per name, exported as PNG and PDF.</PageHead>
      {error && <Alert title="Couldn’t make the card" onClose={() => setError(null)}>{error}</Alert>}
      {existing && (
        <Alert kind="warning" title={`${result.ID_NAME} already has a card`}>
          No new card was made. To replace it, delete the old one in{" "}
          <Link to="/id-cards" className="font-semibold underline underline-offset-4">ID cards</Link> first.
        </Alert>
      )}
      <div className="grid items-start gap-9 md:grid-cols-2">
        <form onSubmit={submit} className="grid gap-5">
          <Field required label="Holder name" value={form.ID_NAME} onChange={set("ID_NAME")} />
          <Field label="Name in the header" hint={`${issuer || "Your organisation"}, if you leave it blank.`} value={form.ORG_NAME} onChange={set("ORG_NAME")} />
          <Button type="submit" disabled={busy} className="min-h-[52px] text-[17px]">
            {busy ? "Making the card…" : "Create ID card"}
          </Button>
        </form>
        <Panel title={result?.BASE64 ? "Card created" : "Live preview"}>
          {result?.BASE64 && (
            <div className="mb-4 flex items-center gap-6 rounded-lg bg-white px-4 py-1">
              <button type="button" onClick={() => download("img")} className={actionCls()}>PNG</button>
              <button type="button" onClick={() => download("pdf")} className={actionCls()}>PDF</button>
              {result.VERIFY_URL && (
                <a href={`/verify/${result.VERIFY_URL.split("/").pop()}`} target="_blank" rel="noreferrer" className={actionCls()}>
                  Verify page
                </a>
              )}
            </div>
          )}
          <div className="mx-auto max-w-[290px] shadow-lg">
            {result?.BASE64 ? (
              <img src={`data:image/png;base64,${result.BASE64}`} alt={`ID card for ${result.ID_NAME}`} className="block w-full" />
            ) : (
              <TemplateArt
                template={idCard}
                label="Preview of the ID card"
                data={{
                  HOLDER_NAME: form.ID_NAME || "Holder name",
                  ORG_NAME: form.ORG_NAME || issuer,
                  ISSUER: issuer,
                  ISSUE_DATE: TODAY,
                }}
              />
            )}
          </div>
        </Panel>
      </div>
    </>
  );
};

export default GenerateId;
