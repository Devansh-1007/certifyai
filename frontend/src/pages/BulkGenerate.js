import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/client";
import { errorMessage, showError } from "../api/errors";
import Alert from "../components/Alert";
import { Badge, Button, Field, PageHead, Panel, Table, TextButton } from "../components/ui";
import classic from "../templates/classicAchievement.json";
import { downloadFile } from "../utils/files";

const FINDING = {
  missing: ["Missing", "bad"],
  whitespace: ["Spacing", "info"],
  casing: ["Capitals", "warn"],
  duplicate_exact: ["Duplicate", "bad"],
  duplicate_near: ["Similar name", "warn"],
};
const STEPS = [["upload", "Upload"], ["review", "Review"], ["progress", "Issue"], ["done", "Download"]];

const words = (name) => name.charAt(0) + name.slice(1).toLowerCase().replace(/_/g, " ");

const BulkGenerate = () => {
  const [templates, setTemplates] = useState([]);
  const [templateName, setTemplateName] = useState(classic.name);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);

  const [step, setStep] = useState("upload"); // upload | review | progress | done
  const [review, setReview] = useState(null); // upload response
  const [rows, setRows] = useState([]); // editable rows
  const [job, setJob] = useState(null); // polled job detail
  const [error, setError] = useState(null); // inline banner (keeps context visible)
  const pollRef = useRef(null);

  useEffect(() => {
    api.get("/templates").then(({ data }) => setTemplates(data.TEMPLATES || [])).catch(() => {});
    return () => clearInterval(pollRef.current);
  }, []);

  // ---- upload ----
  const downloadRosterTemplate = async () => {
    try {
      await downloadFile("/bulk/template", "roster-template.csv", { TEMPLATE_NAME: templateName });
    } catch (err) {
      showError(err, "Couldn't download the template");
    }
  };

  const upload = async (e) => {
    e.preventDefault();
    setError(null);
    if (!file) return setError("Choose a CSV, TSV or Excel file first.");
    const ok = /\.(csv|tsv|txt|xlsx|xlsm)$/i.test(file.name);
    if (!ok) return setError(`"${file.name}" isn't a supported format. Upload .csv, .tsv or .xlsx.`);
    if (file.size > 5 * 1024 * 1024) return setError("File is larger than 5 MB — split the roster.");
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("TEMPLATE_NAME", templateName);
      const { data } = await api.post("/bulk/upload", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setReview(data);
      setRows(data.SUGGESTED_ROWS.map((r) => ({ ...r }))); // start from cleaned rows
      setStep("review");
    } catch (err) {
      setError(errorMessage(err, "Upload failed."));
    } finally {
      setBusy(false);
    }
  };

  // group anomalies by row for quick lookup
  const anomaliesByRow = (review?.REPORT?.anomalies || []).reduce((acc, a) => {
    (acc[a.row] = acc[a.row] || []).push(a);
    return acc;
  }, {});

  const editCell = (i, col) => (e) => {
    const next = rows.slice();
    next[i] = { ...next[i], [col]: e.target.value };
    setRows(next);
  };

  const resetToOriginal = () => setRows(review.ROWS.map((r) => ({ ...r })));

  // ---- approve + poll ----
  const approve = async () => {
    setBusy(true);
    try {
      const { data } = await api.post(`/bulk/jobs/${review.JOB_ID}/approve`, { ROWS: rows });
      setStep("progress");
      setJob({ STATUS: "RENDERING", TOTAL: data.TOTAL, PROCESSED: 0, SUCCEEDED: 0, FAILED: 0 });
      pollRef.current = setInterval(poll, 1200);
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
    }
  };

  const poll = async () => {
    try {
      const { data } = await api.get(`/bulk/jobs/${review.JOB_ID}`);
      setJob(data.JOB);
      if (data.JOB.STATUS === "DONE" || data.JOB.STATUS === "FAILED") {
        clearInterval(pollRef.current);
        setStep("done");
      }
    } catch {
      // The batch keeps running on the server; the next tick asks again.
    }
  };

  const download = async () => {
    try {
      await downloadFile(`/bulk/jobs/${review.JOB_ID}/download`, `certificates_batch_${review.JOB_ID}.zip`);
    } catch (err) {
      showError(err, "Download failed");
    }
  };

  const restart = () => {
    clearInterval(pollRef.current);
    setStep("upload");
    setReview(null);
    setRows([]);
    setJob(null);
    setFile(null);
  };

  // The verify link is generated per certificate, so it is never a roster column.
  const editable = (name) => name !== "VERIFY_URL";
  const columns = (review?.PLACEHOLDERS || []).filter(editable);
  const missing = (review?.UNMAPPED_PLACEHOLDERS || []).filter(editable);
  const counts = review?.REPORT?.counts || {};

  const current = STEPS.findIndex(([key]) => key === step);

  const inputColumn = (c) => ({
    label: words(c),
    cell: (row, i) => (
      <input
        aria-label={`${words(c)}, row ${i + 1}`}
        value={row[c] || ""}
        onChange={editCell(i, c)}
        className="min-h-[44px] w-full rounded-md border border-line bg-white px-2.5 lg:min-w-[10.5rem]"
      />
    ),
  });

  const reviewColumns = [
    { label: "Row", main: true, cell: (_, i) => <span className="text-mute">{i + 1}</span> },
    ...columns.filter((c) => c === review.NAME_FIELD).map(inputColumn),
    {
      label: "Findings",
      actions: true,
      cell: (_, i) => (
        <span className="grid gap-1.5 lg:min-w-[14rem]">
          {(anomaliesByRow[i] || []).map((f, k) => {
            const [label, tone] = FINDING[f.type] || [f.type, "none"];
            return (
              <span key={k} className="text-sm">
                <Badge tone={tone}>{label}</Badge> <span className="text-mute">{f.message}</span>
              </span>
            );
          })}
        </span>
      ),
    },
    ...columns.filter((c) => c !== review.NAME_FIELD).map(inputColumn),
  ];

  return (
    <>
      <PageHead title="Bulk issue">
        Upload a spreadsheet and check the names. Then issue every certificate at once.
      </PageHead>

      <ol className="mb-8 flex flex-wrap gap-x-7 gap-y-2">
        {STEPS.map(([key, label], i) => (
          <li
            key={key}
            aria-current={i === current ? "step" : undefined}
            className={`flex items-center gap-2 ${i === current ? "font-bold" : "text-mute"}`}
          >
            <span
              className={`grid h-7 w-7 place-items-center rounded-full text-sm font-bold ${
                i <= current ? "bg-brand text-white" : "bg-soft text-mute"
              }`}
            >
              {i + 1}
            </span>
            {label}
          </li>
        ))}
      </ol>

      {error && (
        <Alert kind="error" title="Couldn't process that file" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {step === "upload" && (
        <form onSubmit={upload} className="grid max-w-2xl gap-6">
          <Field as="select" label="Template" value={templateName} onChange={(e) => setTemplateName(e.target.value)}>
            <option value={classic.name}>{classic.name}</option>
            {templates
              .filter((t) => t.TEMPLATE_NAME !== classic.name)
              .map((t) => (
                <option key={t.TEMPLATE_NAME} value={t.TEMPLATE_NAME}>{t.TEMPLATE_NAME}</option>
              ))}
          </Field>
          <Panel>
            <label htmlFor="roster" className="mb-2 block font-semibold">Your list</label>
            <input
              id="roster"
              type="file"
              accept=".csv,.tsv,.xlsx,.xlsm"
              aria-describedby="roster-hint"
              onChange={(e) => setFile(e.target.files[0])}
              className="block w-full text-mute file:mr-4 file:min-h-[44px] file:cursor-pointer file:rounded-md file:border file:border-solid file:border-edge file:bg-white file:px-4 file:font-bold file:text-ink"
            />
            <p id="roster-hint" className="mt-3 text-[15px] text-mute">
              CSV, TSV or Excel, up to 5 MB and 2,000 rows. Columns such as “Full name” or “Course”
              are matched to the template for you, and you see the result before anything is issued.
            </p>
            <TextButton onClick={downloadRosterTemplate} className="mt-1">Download a sample CSV for this template</TextButton>
          </Panel>
          <Button type="submit" disabled={busy} className="min-h-[52px] text-[17px]">
            {busy ? "Checking your list…" : "Upload and review"}
          </Button>
        </form>
      )}

      {step === "review" && review && (
        <>
          {review.MAPPING_REPORT?.length > 0 && (
            <Panel title="Your columns" className="mb-6">
              <ul className="flex flex-wrap gap-2">
                {review.MAPPING_REPORT.map((m) => {
                  const sure = m.METHOD === "exact" || m.METHOD === "manual";
                  return (
                    <li key={m.HEADER} className="max-w-full break-words rounded-md border border-line bg-white px-3 py-1.5 text-[15px]">
                      <strong>{m.HEADER}</strong>{" "}
                      {m.PLACEHOLDER ? (
                        <>
                          is used as {words(m.PLACEHOLDER).toLowerCase()}
                          {!sure && <span className="text-warn"> ({m.CONFIDENCE}% sure)</span>}
                        </>
                      ) : (
                        <span className="text-mute">is not used</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </Panel>
          )}

          {missing.length > 0 && (
            <Alert kind="warning">
              No column found for {missing.map((p) => words(p).toLowerCase()).join(", ")}. Every
              certificate will use the default, unless you fill it in below.
            </Alert>
          )}

          <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            <h2 className="mr-2 text-xl font-bold">
              {review.REPORT.total_rows} rows, {review.REPORT.anomaly_count} to check
            </h2>
            {Object.entries(counts).map(([type, n]) => {
              const [label, tone] = FINDING[type] || [type, "none"];
              return <Badge key={type} tone={tone}>{label}: {n}</Badge>;
            })}
            <TextButton onClick={resetToOriginal} className="sm:ml-auto">Undo automatic fixes</TextButton>
          </div>

          <div className="overflow-x-auto">
            <Table
              columns={reviewColumns}
              rows={rows}
              rowKey={(_, i) => i}
              rowClass={(_, i) => ((anomaliesByRow[i] || []).some((f) => f.severity === "high") ? "bg-bad-tint/50" : "")}
            />
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <Button onClick={approve} disabled={busy} className="min-h-[52px] px-7 text-[17px]">
              {busy ? "Starting…" : `Issue ${rows.length} certificate${rows.length === 1 ? "" : "s"}`}
            </Button>
            <Button variant="outline" onClick={restart} className="min-h-[52px]">Cancel</Button>
          </div>
        </>
      )}

      {step === "progress" && job && (
        <Panel title="Issuing certificates…" className="max-w-2xl">
          <div
            role="progressbar"
            aria-label="Certificates issued"
            aria-valuemin={0}
            aria-valuemax={job.TOTAL}
            aria-valuenow={job.PROCESSED}
            className="h-3 overflow-hidden rounded-full bg-line"
          >
            <div
              className="h-full bg-brand transition-all"
              style={{ width: `${job.TOTAL ? (job.PROCESSED / job.TOTAL) * 100 : 0}%` }}
            />
          </div>
          <p className="mt-3 text-mute">
            {job.PROCESSED} of {job.TOTAL} done{job.FAILED > 0 && `, ${job.FAILED} failed`}. You can leave this page; the
            batch will be in{" "}
            <Link to="/batch-jobs" className="font-semibold text-brand underline underline-offset-4">Batch jobs</Link>.
          </p>
        </Panel>
      )}

      {step === "done" && job && (
        <Panel title={job.STATUS === "DONE" ? "Your batch is ready" : "The batch finished with errors"} className="max-w-2xl">
          <p className="mb-5">
            {job.SUCCEEDED} certificate{job.SUCCEEDED === 1 ? "" : "s"} issued
            {job.FAILED > 0 && `, ${job.FAILED} failed`}.
          </p>
          {Array.isArray(job.ERRORS_JSON) && job.ERRORS_JSON.length > 0 && (
            <ul className="mb-5 max-h-48 overflow-y-auto rounded-lg bg-bad-tint p-4 text-[15px] text-bad">
              {job.ERRORS_JSON.map((e, i) => (
                <li key={i}>Row {e.row} ({e.name}): {e.error}</li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap gap-3">
            {job.SUCCEEDED > 0 && <Button onClick={download}>Download zip</Button>}
            <Button variant="outline" onClick={restart}>New batch</Button>
          </div>
        </Panel>
      )}
    </>
  );
};

export default BulkGenerate;
