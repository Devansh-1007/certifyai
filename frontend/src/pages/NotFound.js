import PublicHeader from "../components/PublicHeader";
import { ButtonLink } from "../components/ui";

const NotFound = () => (
  <>
    <PublicHeader />
    <main className="mx-auto max-w-lg px-4 py-14">
      <h1 className="text-3xl font-extrabold leading-tight tracking-tight">Page not found</h1>
      <p className="mb-7 mt-2 text-mute">
        The link may be mistyped, or the page may have moved. To check a certificate, scan
        its QR code.
      </p>
      <ButtonLink to="/">Go to the home page</ButtonLink>
    </main>
  </>
);

export default NotFound;
