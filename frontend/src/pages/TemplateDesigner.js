import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import api from "../api/client";
import { errorMessage } from "../api/errors";
import Alert from "../components/Alert";
import { Button, ButtonLink, Loading, PageHead } from "../components/ui";
import { DESIGN_IDEAS } from "../templates/ideas";

const TemplateDesigner = () => {
  const { state } = useLocation();
  const [prompt, setPrompt] = useState(state?.prompt || "");
  const [template, setTemplate] = useState(null);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(null);
  const [error, setError] = useState(null);

  const design = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setTemplate(null);
    setPreview(null);
    setSaved(null);
    try {
      const { data } = await api.post("/designTemplate", { PROMPT: prompt });
      setTemplate(data.TEMPLATE);
      const res = await api.post("/renderPreview", { TEMPLATE: data.TEMPLATE, DATA: {} });
      setPreview(res.data.BASE64);
    } catch (err) {
      setError(errorMessage(err, "Couldn't make that design."));
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const { data } = await api.post("/saveTemplate", { TEMPLATE: template });
      setSaved(data.TEMPLATE_NAME);
    } catch (err) {
      setError(errorMessage(err, "Couldn't save the template."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHead title="AI Designer">
        Say what the certificate is for and how it should look. You get a template you can save and
        use again. Your saved ones are in{" "}
        <Link to="/templates" className="font-semibold text-brand underline underline-offset-4">Templates</Link>.
      </PageHead>

      <form onSubmit={design}>
        <label htmlFor="prompt" className="mb-1.5 block font-semibold">Describe your certificate</label>
        <textarea
          id="prompt"
          required
          rows={3}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Formal certificate for a hackathon, with a gold border and a QR code"
          className="block w-full rounded-md border border-edge p-3.5 placeholder:text-mute"
        />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {DESIGN_IDEAS.map((idea) => (
            <button
              key={idea}
              type="button"
              onClick={() => setPrompt(idea)}
              className="min-h-[44px] rounded-md bg-soft px-3.5 py-1.5 text-left text-[15px] hover:bg-line"
            >
              {idea}
            </button>
          ))}
        </div>
        <Button type="submit" disabled={busy} className="mt-5 min-h-[52px] w-full px-8 text-[17px] sm:w-auto">
          {busy ? "Designing…" : "Design it"}
        </Button>
      </form>

      <div className="mt-8" aria-live="polite">
        {error && <Alert title="That didn’t work" onClose={() => setError(null)}>{error}</Alert>}
        {busy && (
          <div className="grid aspect-[1600/1130] max-w-4xl place-items-center rounded-xl bg-soft">
            <Loading>Drawing your design. This can take up to a minute.</Loading>
          </div>
        )}
        {preview && (
          <div className="max-w-4xl rounded-xl bg-soft p-4 sm:p-7">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="min-w-0 break-words text-xl font-bold">{template.name}</h2>
              {saved ? (
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-semibold text-ok">Saved</span>
                  <ButtonLink to="/generate-certificate" state={{ template: saved }}>Use this design</ButtonLink>
                </div>
              ) : (
                <Button onClick={save} disabled={saving}>{saving ? "Saving…" : "Save template"}</Button>
              )}
            </div>
            <img src={`data:image/png;base64,${preview}`} alt={`Preview of ${template.name}`} className="mx-auto block max-h-[80vh] max-w-full shadow-lg" />
            <p className="mt-4 text-[15px] text-mute">Words in [brackets] are filled in when you issue a certificate.</p>
            <details className="mt-3">
              <summary className="min-h-[44px] cursor-pointer py-2.5 font-semibold text-brand">Template code</summary>
              <pre className="max-h-96 overflow-auto rounded-lg bg-white p-4 text-sm">{JSON.stringify(template, null, 2)}</pre>
            </details>
          </div>
        )}
      </div>
    </>
  );
};

export default TemplateDesigner;
