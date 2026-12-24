import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import api from "../api/client";
import { errorMessage } from "../api/errors";
import Icon from "../components/Icon";
import PublicHeader from "../components/PublicHeader";
import { Button, Loading } from "../components/ui";

const REASON = {
  not_found: ["Not found", "No certificate or ID card matches this code. It may be mistyped or never issued."],
  tampered: ["Details don’t match", "These details don't match their signature. Treat it as invalid."],
  revoked: ["Revoked", "This was issued but has since been revoked by the issuer."],
};

const Row = ({ label, value }) =>
  value ? (
    <div className="flex justify-between gap-6 border-b border-line py-3 last:border-0">
      <dt className="shrink-0 text-mute">{label}</dt>
      <dd className="min-w-0 break-words text-right font-semibold">{value}</dd>
    </div>
  ) : null;

const Verify = () => {
  const { id } = useParams();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({ loading: true });

  useEffect(() => {
    setState({ loading: true });
    api
      .get(`/verify/${encodeURIComponent(id)}`)
      .then(({ data }) => setState({ data }))
      .catch((err) => {
        const data = err.response?.data;
        // Only a real answer may call a certificate invalid; a sleeping server can't.
        setState(data?.reason ? { data } : { problem: errorMessage(err) });
      });
  }, [id, attempt]);

  const { loading, data, problem } = state;
  const isIdCard = data?.kind === "id_card";
  const noun = isIdCard ? "ID card" : "certificate";
  const [title, blurb] = data?.valid
    ? ["Genuine", `This ${noun} matches its signed record.`]
    : REASON[data?.reason] || ["Invalid", ""];

  return (
    <>
      <PublicHeader />
      <main className="mx-auto max-w-lg px-4 py-10 sm:py-14">
        {loading && <Loading>Checking…</Loading>}

        {problem && (
          <div className="rounded-xl bg-warn-tint p-6 text-warn">
            <h1 className="text-2xl font-extrabold">Couldn’t check it yet</h1>
            <p className="mb-5 mt-1.5">{problem}</p>
            <Button onClick={() => setAttempt((n) => n + 1)}>Try again</Button>
          </div>
        )}

        {data && (
          <div className="overflow-hidden rounded-xl border border-line">
            <div className={`flex items-center gap-4 px-5 py-6 text-white sm:px-7 ${data.valid ? "bg-ok" : "bg-bad"}`}>
              <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-full bg-white ${data.valid ? "text-ok" : "text-bad"}`}>
                <Icon name={data.valid ? "check" : "alert"} size={32} />
              </span>
              <div>
                <h1 className="text-3xl font-extrabold leading-tight">{title}</h1>
                <p className="mt-0.5">{blurb}</p>
              </div>
            </div>
            {data.recipient && (
              <dl className="px-5 py-3 sm:px-7">
                <Row label={isIdCard ? "Holder" : "Recipient"} value={data.recipient} />
                <Row label="Event" value={data.event} />
                <Row label="Issue date" value={data.issue_date} />
                <Row label="Issuer" value={data.issuer} />
                <Row label={isIdCard ? "Card ID" : "Certificate ID"} value={data.uid} />
              </dl>
            )}
          </div>
        )}

        <p className="mt-5 text-sm text-mute">
          Each record is digitally signed. If its details are changed later, this page says so.
        </p>
      </main>
    </>
  );
};

export default Verify;
