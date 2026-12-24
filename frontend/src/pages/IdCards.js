import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Swal from "sweetalert2";
import api from "../api/client";
import { showError } from "../api/errors";

const swalCfg = { background: "#0f172a", color: "#e2e8f0" };

const STATUS = {
  VALID: ["Valid", "bg-emerald-500/20 text-emerald-300"],
  REVOKED: ["Revoked", "bg-rose-500/20 text-rose-300"],
};
const NO_RECORD = ["Not verifiable", "bg-slate-700/50 text-slate-400"];

const IdCards = () => {
  const [cards, setCards] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    api
      .get("/idCards")
      .then(({ data }) => setCards(data.ID_CARDS || []))
      .catch(() => setCards([]))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const change = async (c, path, title, text, button) => {
    const confirm = await Swal.fire({
      icon: "warning",
      title,
      text,
      showCancelButton: true,
      confirmButtonText: button,
      confirmButtonColor: path === "/reinstateId" ? "#059669" : "#e11d48",
      ...swalCfg,
    });
    if (!confirm.isConfirmed) return;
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
      const res = await api.get("/getId", {
        params: { ID_NAME: name, EXTENSION: ext },
        responseType: "blob",
      });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${name}.${ext === "pdf" ? "pdf" : "png"}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      Swal.fire({ icon: "error", title: "Download failed", text: "File not found on server.", ...swalCfg });
    }
  };

  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <div className="mb-8 flex items-end justify-between">
        <div>
          <h1 className="mb-2 font-display text-3xl text-slate-50">ID cards</h1>
          <p className="text-sm text-slate-400">Every ID card you've generated.</p>
        </div>
        <Link to="/generate-id" className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400">
          + New ID card
        </Link>
      </div>

      {loading ? (
        <p className="text-slate-500">Loading…</p>
      ) : cards.length === 0 ? (
        <p className="text-slate-500">No ID cards yet — generate one to see it here.</p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-800">
          <table className="w-full text-sm">
            <thead className="bg-slate-900/80 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-2">Holder</th>
                <th className="px-4 py-2">Created</th>
                <th className="px-4 py-2">Status</th>
                <th className="px-4 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {cards.map((c) => {
                const [label, cls] = STATUS[c.STATUS] || NO_RECORD;
                return (
                <tr key={c.ID_NAME} className="border-t border-slate-800/70">
                  <td className="px-4 py-3 font-medium text-slate-100">{c.ID_NAME}</td>
                  <td className="px-4 py-3 text-slate-400">{c.CREATED_ON}</td>
                  <td className="px-4 py-3">
                    <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs ${cls}`}>{label}</span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <button onClick={() => download(c.ID_NAME, "img")} className="mr-3 text-amber-400 hover:underline">PNG</button>
                    <button onClick={() => download(c.ID_NAME, "pdf")} className="mr-3 text-amber-400 hover:underline">PDF</button>
                    {c.STATUS && (
                      <button onClick={() => toggleRevoke(c)} className={`mr-3 hover:underline ${c.STATUS === "REVOKED" ? "text-emerald-400" : "text-rose-400"}`}>
                        {c.STATUS === "REVOKED" ? "Reinstate" : "Revoke"}
                      </button>
                    )}
                    <button onClick={() => remove(c)} className="text-rose-400 hover:underline">Delete</button>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
};

export default IdCards;
