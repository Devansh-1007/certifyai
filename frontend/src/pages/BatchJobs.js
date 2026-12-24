import { useEffect, useState } from "react";
import api from "../api/client";
import { confirmAction, errorMessage, showError } from "../api/errors";
import Alert from "../components/Alert";
import { Badge, Button, ButtonLink, Empty, Loading, PageHead, Table, TextButton } from "../components/ui";
import { downloadFile } from "../utils/files";
import { formatDateTime } from "../utils/dates";

const STATUS = {
  PENDING_REVIEW: ["Not approved", "warn"],
  RENDERING: ["Issuing", "info"],
  DONE: ["Done", "ok"],
  FAILED: ["Failed", "bad"],
};

const BatchJobs = () => {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = () => {
    setLoading(true);
    api
      .get("/bulk/jobs")
      .then(({ data }) => {
        setJobs(data.JOBS || []);
        setError(null);
      })
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const download = async (id) => {
    try {
      await downloadFile(`/bulk/jobs/${id}/download`, `certificates_batch_${id}.zip`);
    } catch (err) {
      showError(err, "Download failed");
    }
  };

  const remove = async (id) => {
    const ok = await confirmAction({
      title: `Delete batch #${id}?`,
      text: "This permanently deletes the uploaded list and the zip file. Certificates it issued stay valid; delete those on the Certificates page.",
      button: "Delete",
      danger: true,
    });
    if (!ok) return;
    try {
      await api.delete(`/bulk/jobs/${id}`);
      load();
    } catch (err) {
      showError(err, "Delete failed");
    }
  };

  const columns = [
    { label: "Batch", main: true, cell: (j) => `#${j.JOB_ID}` },
    { label: "Template", cell: (j) => j.TEMPLATE_NAME },
    {
      label: "Status",
      cell: (j) => {
        const [label, tone] = STATUS[j.STATUS] || [j.STATUS, "none"];
        return <Badge tone={tone}>{label}</Badge>;
      },
    },
    { label: "Issued", cell: (j) => `${j.SUCCEEDED} of ${j.TOTAL}${j.FAILED ? `, ${j.FAILED} failed` : ""}` },
    { label: "Started", cell: (j) => formatDateTime(j.CREATED_ON) },
    {
      label: "Actions",
      actions: true,
      right: true,
      cell: (j) => (
        <span className="flex flex-wrap gap-x-5 lg:justify-end">
          {j.STATUS === "DONE" && j.SUCCEEDED > 0 && (
            <TextButton onClick={() => download(j.JOB_ID)}>Download zip</TextButton>
          )}
          <TextButton tone="bad" onClick={() => remove(j.JOB_ID)}>Delete</TextButton>
        </span>
      ),
    },
  ];

  return (
    <>
      <PageHead
        title="Batch jobs"
        action={
          <>
            <Button variant="outline" onClick={load} disabled={loading}>Refresh</Button>
            <ButtonLink to="/bulk">New batch</ButtonLink>
          </>
        }
      >
        Your bulk certificate runs.
      </PageHead>
      {error && <Alert title="Couldn’t load your batches">{error}</Alert>}
      {loading ? (
        <Loading />
      ) : jobs.length === 0 ? (
        !error && (
          <Empty title="No batches yet" action={<ButtonLink to="/bulk">Issue in bulk</ButtonLink>}>
            Upload a spreadsheet to issue many certificates at once.
          </Empty>
        )
      ) : (
        <Table columns={columns} rows={jobs} rowKey={(j) => j.JOB_ID} />
      )}
    </>
  );
};

export default BatchJobs;
