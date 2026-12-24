import { useEffect, useState } from "react";
import api from "../api/client";
import { confirmAction, errorMessage, showError } from "../api/errors";
import Alert from "../components/Alert";
import { Badge, ButtonLink, Empty, Loading, PageHead, Search, Table, TextButton } from "../components/ui";
import { downloadFile } from "../utils/files";
import { formatDay } from "../utils/dates";

const STATUS = { VALID: ["Valid", "ok"], REVOKED: ["Revoked", "bad"] };
const NO_RECORD = ["Not verifiable", "none"];

const IdCards = () => {
  const [cards, setCards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState("");

  const load = () => {
    api
      .get("/idCards")
      .then(({ data }) => {
        setCards(data.ID_CARDS || []);
        setError(null);
      })
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const change = async (c, path, title, text, button) => {
    if (!(await confirmAction({ title, text, button, danger: path !== "/reinstateId" }))) return;
    try {
      await api.post(path, { ID_NAME: c.ID_NAME });
      load();
    } catch (err) {
      showError(err, `${button} failed`);
    }
  };

  const toggleRevoke = (c) =>
    c.STATUS === "REVOKED"
      ? change(c, "/reinstateId", "Reinstate ID card?", `${c.ID_NAME}'s card will verify as genuine again.`, "Reinstate")
      : change(c, "/revokeId", "Revoke ID card?", `Anyone scanning ${c.ID_NAME}'s card will see that it was revoked. You can reinstate it later.`, "Revoke");

  const remove = (c) =>
    change(c, "/deleteId", "Delete ID card?", `This permanently deletes ${c.ID_NAME}'s card and its files. Its QR code will show "Not found".`, "Delete");

  const download = async (name, ext) => {
    try {
      await downloadFile("/getId", `${name}.${ext === "pdf" ? "pdf" : "png"}`, { ID_NAME: name, EXTENSION: ext });
    } catch (err) {
      showError(err, "Download failed");
    }
  };

  const shown = cards.filter((c) => c.ID_NAME.toLowerCase().includes(query.trim().toLowerCase()));

  const columns = [
    { label: "Holder", main: true, cell: (c) => c.ID_NAME },
    { label: "Created", cell: (c) => formatDay(c.CREATED_ON) },
    {
      label: "Status",
      cell: (c) => {
        const [label, tone] = STATUS[c.STATUS] || NO_RECORD;
        return <Badge tone={tone}>{label}</Badge>;
      },
    },
    {
      label: "Actions",
      actions: true,
      right: true,
      cell: (c) => (
        <span className="flex flex-wrap gap-x-5 lg:justify-end">
          <TextButton onClick={() => download(c.ID_NAME, "img")}>PNG</TextButton>
          <TextButton onClick={() => download(c.ID_NAME, "pdf")}>PDF</TextButton>
          {c.STATUS && (
            <TextButton tone={c.STATUS === "REVOKED" ? "ok" : "bad"} onClick={() => toggleRevoke(c)}>
              {c.STATUS === "REVOKED" ? "Reinstate" : "Revoke"}
            </TextButton>
          )}
          <TextButton tone="bad" onClick={() => remove(c)}>Delete</TextButton>
        </span>
      ),
    },
  ];

  return (
    <>
      <PageHead title="ID cards" action={<ButtonLink to="/generate-id">New ID card</ButtonLink>}>
        Every ID card you have made.
      </PageHead>
      {error && <Alert title="Couldn’t load your ID cards">{error}</Alert>}
      {loading ? (
        <Loading />
      ) : cards.length === 0 ? (
        !error && (
          <Empty title="No ID cards yet" action={<ButtonLink to="/generate-id">Make your first one</ButtonLink>}>
            Cards you make will be listed here.
          </Empty>
        )
      ) : (
        <>
          <Search label="Search by name" value={query} onChange={setQuery} />
          {shown.length ? (
            <Table columns={columns} rows={shown} rowKey={(c) => c.ID_NAME} />
          ) : (
            <Empty title={`Nothing matches “${query.trim()}”`} />
          )}
        </>
      )}
    </>
  );
};

export default IdCards;
