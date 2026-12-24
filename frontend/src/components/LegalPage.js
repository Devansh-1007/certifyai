import { Link } from "react-router-dom";
import PublicHeader from "./PublicHeader";

const LINK = "break-words font-semibold text-brand underline underline-offset-4";
const EMAIL = "choudhary.devansh1007@gmail.com";

export const ContactLink = ({ children = EMAIL, ...props }) => (
  <a href={`mailto:${EMAIL}?subject=CertifyAI`} className={LINK} {...props}>{children}</a>
);

export const LegalLink = (props) => (
  <Link className={LINK} {...props} />
);

const LegalPage = ({ title, intro, sections }) => (
  <>
    <PublicHeader />
    <main className="mx-auto max-w-2xl px-4 py-10 text-[17px] leading-relaxed sm:py-14">
      <h1 className="text-4xl font-extrabold leading-tight tracking-tight">{title}</h1>
      <p className="mt-2 text-mute">Last updated 25 December 2026</p>
      <p className="mt-6">{intro}</p>
      {sections.map(([heading, body]) => (
        <section key={heading}>
          <h2 className="mb-2 mt-9 text-xl font-bold">{heading}</h2>
          <div className="space-y-3 [&_li]:mt-1.5 [&_ul]:list-disc [&_ul]:pl-5">{body}</div>
        </section>
      ))}
    </main>
  </>
);

export default LegalPage;
