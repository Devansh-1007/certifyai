import { useCallback, useEffect, useState } from "react";
import api from "../api/client";
import { errorMessage, showSuccess } from "../api/errors";
import Alert from "../components/Alert";
import { Badge, Button, Field, PageHead, Panel, Table, TextButton } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { formatDateTime } from "../utils/dates";

const ROLE_TONE = { owner: "warn", admin: "info", member: "none" };

/** Organisation settings + membership. Owners/admins only (route-guarded). */
const Team = () => {
  const { org, isOwner, logout, setOrg, user } = useAuth();
  const [members, setMembers] = useState([]);
  const [usage, setUsage] = useState(null);
  const [profile, setProfile] = useState({ NAME: "", BRAND_COLOR: "" });
  const [invite, setInvite] = useState({ EMAIL: "", FULL_NAME: "", PASSWORD: "", ROLE: "member" });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [typedName, setTypedName] = useState("");
  const [deleteError, setDeleteError] = useState(null);

  const load = useCallback(async () => {
    try {
      const [o, m] = await Promise.all([api.get("/auth/organisation"), api.get("/auth/members")]);
      setProfile({
        NAME: o.data.ORGANISATION?.NAME || "",
        BRAND_COLOR: o.data.ORGANISATION?.BRAND_COLOR || "",
      });
      setUsage(o.data.USAGE);
      setOrg(o.data.ORGANISATION);
      setMembers(m.data.MEMBERS || []);
    } catch (err) {
      setError(errorMessage(err));
    }
    // setOrg identity is stable enough here; refetching on every render would loop
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { load(); }, [load]);

  const saveProfile = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { data } = await api.patch("/auth/organisation", profile);
      setOrg(data.ORGANISATION);
      showSuccess("Organisation updated");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const addMember = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.post("/auth/members", invite);
      setInvite({ EMAIL: "", FULL_NAME: "", PASSWORD: "", ROLE: "member" });
      showSuccess("Teammate added", "Share the password with them to sign in.");
      load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const deleteOrganisation = async (e) => {
    e.preventDefault();
    setBusy(true);
    setDeleteError(null);
    try {
      await api.delete("/auth/organisation", { data: { NAME: typedName } });
      logout();
      showSuccess("Organisation deleted", "Everything it held is gone, and you are signed out.");
    } catch (err) {
      setDeleteError(errorMessage(err));
      setBusy(false);
    }
  };

  const patchMember = async (id, body) => {
    try {
      const { data } = await api.patch(`/auth/members/${id}`, body);
      setMembers(data.MEMBERS || []);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const columns = [
    {
      label: "Name",
      main: true,
      cell: (m) => (
        <>
          {m.FULL_NAME || m.EMAIL}
          {m.USER_ID === user?.USER_ID && <span className="font-normal text-mute"> (you)</span>}
        </>
      ),
    },
    { label: "Email", cell: (m) => <span className="break-all">{m.EMAIL}</span> },
    {
      label: "Role",
      cell: (m) =>
        isOwner && m.USER_ID !== user?.USER_ID ? (
          <select
            aria-label={`Role for ${m.EMAIL}`}
            value={m.ROLE}
            onChange={(e) => patchMember(m.USER_ID, { ROLE: e.target.value })}
            className="min-h-[44px] rounded-md border border-edge bg-white px-2.5"
          >
            <option value="member">Member</option>
            <option value="admin">Admin</option>
            <option value="owner">Owner</option>
          </select>
        ) : (
          <Badge tone={ROLE_TONE[m.ROLE]} className="capitalize">{m.ROLE}</Badge>
        ),
    },
    { label: "Last sign-in", cell: (m) => (m.LAST_LOGIN_ON ? formatDateTime(m.LAST_LOGIN_ON) : "Never") },
    {
      label: "Access",
      right: true,
      cell: (m) => (
        <span className="inline-flex items-center gap-4">
          {m.STATUS !== "active" && <Badge tone="bad" className="capitalize">{m.STATUS}</Badge>}
          {isOwner && m.USER_ID !== user?.USER_ID ? (
            <TextButton
              tone={m.STATUS === "active" ? "bad" : "ok"}
              onClick={() => patchMember(m.USER_ID, { STATUS: m.STATUS === "active" ? "suspended" : "active" })}
            >
              {m.STATUS === "active" ? "Suspend" : "Restore"}
            </TextButton>
          ) : (
            m.STATUS === "active" && <span className="text-mute">Active</span>
          )}
        </span>
      ),
    },
  ];

  const setInviteField = (k) => (e) => setInvite({ ...invite, [k]: e.target.value });

  return (
    <>
      <PageHead title={org?.NAME || "Organisation"}>
        <span className="capitalize">{org?.PLAN || "free"}</span> plan
      </PageHead>

      {error && <Alert kind="error" onClose={() => setError(null)}>{error}</Alert>}

      {usage && (
        <div className="mb-8 flex flex-wrap gap-x-9 gap-y-3 border-b border-line pb-5">
          {[
            ["certificates", usage.CERTIFICATES], ["ID cards", usage.ID_CARDS],
            ["templates", usage.TEMPLATES], ["batch jobs", usage.BATCHES], ["active members", usage.MEMBERS],
          ].map(([label, n]) => (
            <p key={label} className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold tracking-tight">{n}</span>
              <span className="text-mute">{label}</span>
            </p>
          ))}
        </div>
      )}

      <section className="mb-10">
        <h2 className="mb-3 text-[22px] font-extrabold">Members</h2>
        <Table columns={columns} rows={members} rowKey={(m) => m.USER_ID} />
      </section>

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Panel title="Add a teammate" note="They sign in with this email and password.">
          <form onSubmit={addMember} className="grid gap-4 sm:grid-cols-2">
            <Field required type="email" autoComplete="off" label="Email" value={invite.EMAIL} onChange={setInviteField("EMAIL")} />
            <Field label="Name" autoComplete="off" value={invite.FULL_NAME} onChange={setInviteField("FULL_NAME")} />
            <Field
              required
              type="password"
              minLength={8}
              autoComplete="new-password"
              label="Temporary password"
              hint="At least 8 characters."
              value={invite.PASSWORD}
              onChange={setInviteField("PASSWORD")}
            />
            <Field as="select" label="Role" value={invite.ROLE} onChange={setInviteField("ROLE")}>
              <option value="member">Member</option>
              <option value="admin">Admin</option>
              {isOwner && <option value="owner">Owner</option>}
            </Field>
            <Button type="submit" disabled={busy} className="sm:col-span-2 sm:justify-self-start">Add teammate</Button>
          </form>
        </Panel>

        <Panel title="Organisation profile" note="The name is printed as the issuer on certificates and ID cards.">
          <form onSubmit={saveProfile} className="grid gap-4">
            <Field required label="Name" value={profile.NAME} onChange={(e) => setProfile({ ...profile, NAME: e.target.value })} />
            <div className="flex items-end gap-3">
              <Field
                label="Brand colour"
                className="flex-1"
                placeholder="#1733A6"
                value={profile.BRAND_COLOR}
                onChange={(e) => setProfile({ ...profile, BRAND_COLOR: e.target.value })}
              />
              <span
                aria-hidden="true"
                className="h-12 w-12 shrink-0 rounded-md border border-edge"
                style={{ background: /^#[0-9A-Fa-f]{6}$/.test(profile.BRAND_COLOR) ? profile.BRAND_COLOR : "transparent" }}
              />
            </div>
            <Button type="submit" disabled={busy} className="sm:justify-self-start">Save changes</Button>
          </form>
        </Panel>
      </div>

      {isOwner && org?.NAME && (
        <Panel
          title="Delete organisation"
          note="This permanently deletes every certificate, ID card, template, batch and member account. QR codes will show “Not found”. It can't be undone, so download what you need first."
          className="mt-6"
        >
          {deleteError && <Alert title="Couldn’t delete the organisation">{deleteError}</Alert>}
          <form onSubmit={deleteOrganisation} className="grid max-w-md gap-4">
            <Field
              required
              autoComplete="off"
              label={`Type “${org.NAME}” to confirm`}
              value={typedName}
              onChange={(e) => setTypedName(e.target.value)}
            />
            <Button
              type="submit"
              variant="danger"
              disabled={busy || typedName.trim() !== org.NAME.trim()}
              className="sm:justify-self-start"
            >
              {busy ? "Deleting…" : "Delete organisation"}
            </Button>
          </form>
        </Panel>
      )}
    </>
  );
};

export default Team;
