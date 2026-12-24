import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Logo, Rosette } from "../components/Brand";
import Icon from "../components/Icon";
import { ContactLink } from "../components/LegalPage";
import PublicHeader from "../components/PublicHeader";
import TemplateArt from "../components/TemplateArt";
import { Button, ButtonLink, inputCls } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import classic from "../templates/classicAchievement.json";
import modern from "../templates/sampleModern.json";
import night from "../templates/sampleNight.json";
import { SAMPLE } from "../templates/sample";

const RESULTS = [
  { name: "Genuine", why: "Signature matches", color: "bg-ok", title: "Genuine", line: "This certificate matches its signed record." },
  { name: "Changed", why: "Details were edited", color: "bg-warn", title: "Details don’t match", line: "The record was changed after it was signed.", event: "Annual Symposium 2028" },
  { name: "Revoked", why: "Withdrawn by the issuer", color: "bg-bad", title: "Revoked", line: "The issuer has withdrawn this certificate." },
];

const ROSTER = [
  ["Meera Iyer", "Ready", "text-ok"],
  ["KABIR SHAH", "Fixed to Kabir Shah", "text-brand"],
  ["Ananya Rao", "Ready", "text-ok"],
  ["Ananya Rao", "Same name as row 3", "text-bad"],
  ["(blank)", "Name is missing", "text-bad"],
];

const DESIGNS = [
  [classic, "Formal, gold border, landscape"],
  [modern, "Clean and modern, one blue band"],
  [night, "Dark, for an awards night"],
];

const H2 = "text-3xl font-extrabold leading-[1.1] tracking-tight sm:text-[42px]";
const FOOTER_LINK = "inline-flex min-h-[44px] items-center font-semibold underline-offset-4 hover:underline";

const Home = () => {
  const { isAuthed } = useAuth();
  const navigate = useNavigate();
  const [result, setResult] = useState(RESULTS[0]);
  const [code, setCode] = useState("");

  const check = (e) => {
    e.preventDefault();
    const id = code.trim().replace(/\/+$/, "").split("/").pop();
    if (id) navigate(`/verify/${encodeURIComponent(id)}`);
  };

  return (
    <div className="overflow-x-clip text-[17px]">
      <div className="relative overflow-hidden bg-brand text-white">
        <Rosette className="-right-56 -top-28 w-[980px] max-w-none" />
        <PublicHeader onBlue />
        <section className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-10 sm:px-6 lg:grid-cols-2 lg:pb-24 lg:pt-14">
          <div>
            <h1 className="text-[42px] font-extrabold leading-[1.03] tracking-tight sm:text-6xl">
              Certificates anyone can check
            </h1>
            <p className="mb-8 mt-5 max-w-md text-xl leading-snug text-brand-tint">
              Describe a design, add your names, and issue. Every certificate carries a signed QR
              code that shows whether it is real.
            </p>
            <div className="flex flex-wrap gap-3">
              <ButtonLink variant="light" to={isAuthed ? "/generate-certificate" : "/signup"}>
                {isAuthed ? "New certificate" : "Start free"}
              </ButtonLink>
              <a
                href="#check"
                className="inline-flex min-h-[44px] items-center rounded-md border border-[#9FB1F7] px-5 font-bold hover:bg-brand-dark"
              >
                Check a certificate
              </a>
            </div>
          </div>
          <div className="relative pb-12">
            <div className="-rotate-2 shadow-2xl">
              <TemplateArt template={classic} data={SAMPLE} label="Sample certificate for Meera Iyer with a QR code" />
            </div>
            <div className="absolute bottom-0 left-[27%] flex items-center gap-3.5 rounded-lg bg-white px-4 py-3 text-ink shadow-xl">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ok text-white">
                <Icon name="check" size={24} />
              </span>
              <div>
                <p className="font-extrabold leading-tight">Genuine</p>
                <p className="text-sm text-mute">Issued by Riverside College</p>
              </div>
            </div>
          </div>
        </section>
      </div>

      <section id="check" className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2">
        <div>
          <h2 className={H2}>Scan it and know in seconds</h2>
          <p className="mb-5 mt-4 max-w-lg text-mute">
            The QR opens a public page, with no login. No phone handy? Type the ID or link instead.
          </p>
          <form onSubmit={check} className="mb-9 flex max-w-lg flex-wrap gap-2.5">
            <input
              required
              aria-label="Certificate ID or link"
              placeholder="Certificate ID or link"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className={`${inputCls} !w-auto min-w-0 flex-[1_1_220px]`}
            />
            <Button type="submit">Check</Button>
          </form>
          <p className="mb-2 font-bold">What people see</p>
          <div role="group" aria-label="Example results" className="border-t border-line">
            {RESULTS.map((r) => (
              <button
                key={r.name}
                type="button"
                aria-pressed={r === result}
                onClick={() => setResult(r)}
                className={`flex min-h-[60px] w-full items-center gap-4 border-b border-line px-3.5 py-2 text-left ${
                  r === result ? "bg-soft" : "hover:bg-soft"
                }`}
              >
                <span className={`h-3.5 w-3.5 shrink-0 rounded-full ${r.color}`} />
                <span className="w-20 shrink-0 font-bold">{r.name}</span>
                <span className="text-base text-mute">{r.why}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="rounded-xl bg-soft p-4 sm:p-11">
          <div className="mx-auto max-w-[420px] overflow-hidden rounded-lg bg-white shadow-lg">
            <div className={`px-6 py-6 text-white ${result.color}`}>
              <p className="text-3xl font-extrabold leading-tight">{result.title}</p>
              <p className="mt-1.5 text-base">{result.line}</p>
            </div>
            <dl className="px-6 pb-5 pt-2 text-base">
              {[
                ["Recipient", SAMPLE.RECIPIENT_NAME],
                ["Event", result.event || SAMPLE.EVENT_NAME],
                ["Issue date", SAMPLE.ISSUE_DATE],
                ["Issuer", SAMPLE.SIGNATORY_NAME],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 border-b border-line py-2.5">
                  <dt className="text-mute">{k}</dt>
                  <dd className="text-right font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <div className="bg-ink text-white">
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2">
          <div className="overflow-hidden rounded-lg bg-white text-base text-ink max-lg:order-2">
            <p className="border-b border-line px-5 py-3.5 font-bold">symposium-list.csv</p>
            {ROSTER.map(([name, note, cls], i) => (
              <div
                key={i}
                className={`flex flex-wrap items-center gap-x-4 border-b border-line px-5 py-3 last:border-0 ${
                  cls === "text-bad" ? "bg-bad-tint" : ""
                }`}
              >
                <span className="flex-[1_1_130px] font-semibold">{name}</span>
                <span className={`text-[15px] font-semibold ${cls}`}>{note}</span>
              </div>
            ))}
          </div>
          <div>
            <h2 className={H2}>One spreadsheet, up to 2,000 certificates</h2>
            <p className="mb-7 mt-4 max-w-md text-[#D3D4DB]">
              Upload a CSV or Excel file. Repeated names, odd capitals and missing details are
              flagged before anything is issued, and you download everything as one zip.
            </p>
            <ButtonLink variant="danger" to={isAuthed ? "/bulk" : "/signup"}>
              Issue in bulk <Icon name="arrow" />
            </ButtonLink>
          </div>
        </section>
      </div>

      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <h2 className={H2}>Say what you want. Get a design.</h2>
        <div className="mt-8 grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
          {DESIGNS.map(([template, prompt]) => (
            <figure key={prompt}>
              <div className="border border-line">
                <TemplateArt template={template} data={SAMPLE} label={`Sample design: ${prompt}`} />
              </div>
              <figcaption className="mt-3 text-base text-mute">“{prompt}”</figcaption>
            </figure>
          ))}
        </div>
      </section>

      <footer className="bg-soft">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-7 sm:px-6">
          <Logo />
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6">
            <a href="#check" className={FOOTER_LINK}>Check a certificate</a>
            {isAuthed ? (
              <Link to="/dashboard" className={FOOTER_LINK}>Dashboard</Link>
            ) : (
              <>
                <Link to="/login" className={FOOTER_LINK}>Sign in</Link>
                <Link to="/signup" className={FOOTER_LINK}>Start free</Link>
              </>
            )}
            <Link to="/privacy" className={FOOTER_LINK}>Privacy</Link>
            <Link to="/terms" className={FOOTER_LINK}>Terms</Link>
            <ContactLink className={FOOTER_LINK}>Contact</ContactLink>
          </nav>
          <p className="w-full text-[15px] text-mute">Names and certificates on this page are examples.</p>
        </div>
      </footer>
    </div>
  );
};

export default Home;
