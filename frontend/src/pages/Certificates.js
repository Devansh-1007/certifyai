import { useEffect, useState } from "react";
import api from "../api/client";
import { confirmAction, errorMessage, showError } from "../api/errors";
import Alert from "../components/Alert";
import { Badge, ButtonLink, Empty, Loading, PageHead, Search, Table, TextButton, actionCls } from "../components/ui";
import { downloadFile } from "../utils/files";
import { formatDay } from "../utils/dates";

const Certificates = () => {
  const [certs, setCerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState("");

  const load = () => {
    api
      .get("/myCertificates")
      .then(({ data }) => {
        setCerts(data.CERTIFICATES || []);
        setError(null);
      })
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const download = async (c, ext) => {
    try {
      await downloadFile("/getCertificate", `${c.RECIPIENT_NAME}.${ext === "pdf" ? "pdf" : "png"}`, {
        CERT_UID: c.CERT_UID,
        EXTENSION: ext,
      });
    } catch (err) {
      showError(err, "Download failed");
    }
  };

  const toggleRevoke = async (c) => {
    const revoking = c.STATUS !== "REVOKED";
    const ok = await confirmAction({
      title: revoking ? "Revoke certificate?" : "Reinstate certificate?",
      text: revoking
        ? `Anyone scanning ${c.RECIPIENT_NAME}'s certificate will see that it was revoked. You can reinstate it later.`
        : `${c.RECIPIENT_NAME}'s certificate will verify as genuine again.`,
      button: revoking ? "Revoke" : "Reinstate",
      danger: revoking,
    });
    if (!ok) return;
    try {
      await api.post(`/${revoking ? "revoke" : "reinstate"}Certificate/${c.CERT_UID}`);
      load();
    } catch (err) {
      showError(err, revoking ? "Revoke failed" : "Reinstate failed");
    }
  };

  const remove = async (c) => {
    const ok = await confirmAction({
      title: "Delete certificate?",
      text: `This permanently deletes ${c.RECIPIENT_NAME}'s certificate and its files. Its QR code will show "Not found". If it came from a batch, the uploaded list stays until you delete that batch.`,
      button: "Delete",
      danger: true,
    });
    if (!ok) return;
    try {
      await api.post(`/deleteCertificate/${c.CERT_UID}`);
      load();
    } catch (err) {
      showError(err, "Delete failed");
    }
  };

  const q = query.trim().toLowerCase();
  const shown = certs.filter((c) =>
    [c.RECIPIENT_NAME, c.EVENT_NAME, c.CERT_UID].some((v) => (v || "").toLowerCase().includes(q))
  );

  const columns = [
    { label: "Recipient", main: true, cell: (c) => c.RECIPIENT_NAME },
    { label: "Event", cell: (c) => c.EVENT_NAME || "—" },
    { label: "Issued", cell: (c) => formatDay(c.CREATED_ON) },
    {
      label: "Status",
      cell: (c) => <Badge tone={c.STATUS === "REVOKED" ? "bad" : "ok"}>{c.STATUS === "REVOKED" ? "Revoked" : "Valid"}</Badge>,
    },
    {
      label: "Actions",
      actions: true,
      right: true,
      cell: (c) => (
        <span className="flex flex-wrap gap-x-5 lg:justify-end">
          <TextButton onClick={() => download(c, "img")}>PNG</TextButton>
          <TextButton onClick={() => download(c, "pdf")}>PDF</TextButton>
          <a href={`/verify/${c.CERT_UID}`} target="_blank" rel="noreferrer" className={actionCls()}>Verify page</a>
          <TextButton tone={c.STATUS === "REVOKED" ? "ok" : "bad"} onClick={() => toggleRevoke(c)}>
            {c.STATUS === "REVOKED" ? "Reinstate" : "Revoke"}
          </TextButton>
          <TextButton tone="bad" onClick={() => remove(c)}>Delete</TextButton>
        </span>
      ),
    },
  ];

  return (
    <>
      <PageHead title="Certificates" action={<ButtonLink to="/generate-certificate">New certificate</ButtonLink>}>
        Everything you have issued.
      </PageHead>
      {error && <Alert title="Couldn’t load your certificates">{error}</Alert>}
      {loading ? (
        <Loading />
      ) : certs.length === 0 ? (
        !error && (
          <Empty title="No certificates yet" action={<ButtonLink to="/generate-certificate">Issue your first one</ButtonLink>}>
            Certificates you issue will be listed here.
          </Empty>
        )
      ) : (
        <>
          <Search label="Search by name, event or ID" value={query} onChange={setQuery} />
          {shown.length ? (
            <Table columns={columns} rows={shown} rowKey={(c) => c.CERT_UID} />
          ) : (
            <Empty title={`Nothing matches “${query.trim()}”`} />
          )}
        </>
      )}
    </>
  );
};

export default Certificates;
