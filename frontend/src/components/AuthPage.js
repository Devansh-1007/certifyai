import PublicHeader from "./PublicHeader";
import TemplateArt from "./TemplateArt";
import { Rosette } from "./Brand";
import classic from "../templates/classicAchievement.json";
import { SAMPLE } from "../templates/sample";

/** Sign-in and sign-up: the form beside a sample certificate. */
const AuthPage = ({ title, intro, children }) => (
  <>
    <PublicHeader />
    <div className="lg:grid lg:min-h-[calc(100vh-69px)] lg:grid-cols-2">
      <main className="mx-auto w-full max-w-md px-4 py-10 sm:py-14">
        <h1 className="text-3xl font-extrabold leading-tight tracking-tight">{title}</h1>
        <p className="mb-7 mt-1.5 text-mute">{intro}</p>
        {children}
      </main>
      <div className="relative hidden place-items-center overflow-hidden bg-brand p-12 lg:grid">
        <Rosette className="-right-40 -top-24 w-[900px] max-w-none" />
        <div className="relative w-full max-w-xl -rotate-2 shadow-2xl">
          <TemplateArt template={classic} data={SAMPLE} label="Sample certificate" />
        </div>
      </div>
    </div>
  </>
);

export default AuthPage;
