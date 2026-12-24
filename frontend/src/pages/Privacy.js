import LegalPage, { ContactLink, LegalLink } from "../components/LegalPage";

const SECTIONS = [
  ["Two kinds of people", (
    <>
      <p>
        <b>Account holders</b> sign in and issue certificates for their organisation.{" "}
        <b>Certificate holders</b> are the people named on certificates and ID cards.
      </p>
      <p>
        The organisation decides whose names to add and why. If your name is on a certificate and you
        want it changed or removed, ask that organisation first. You can also write to us.
      </p>
    </>
  )],
  ["What we store", (
    <ul>
      <li><b>Account:</b> your name, email, organisation, role and last sign-in time. A password is stored only as a hash, so we can't read it.</li>
      <li><b>Google sign-in:</b> your name, email, Google account ID and profile picture link. We never get your Google password.</li>
      <li><b>Certificates and ID cards:</b> the name, event, date and signatory you enter, and the finished files.</li>
      <li><b>Bulk lists:</b> the rows you upload, together with the result of that batch.</li>
      <li><b>Designs:</b> the templates you save.</li>
      <li><b>Technical logs:</b> what our hosting providers record to run the service, such as IP address and time. Our own logs can include an email address or a file name.</li>
    </ul>
  )],
  ["What anyone can see", (
    <>
      <p>
        Every certificate and ID card has a page that opens from its QR code, with no sign-in. It shows
        the holder's name, event, issue date, issuer and whether it is valid. Anyone who has the code or
        link can see this. That is how a certificate is checked.
      </p>
      <p>We ask search engines not to list these pages. A revoked certificate still shows its details, marked as revoked.</p>
    </>
  )],
  ["How we use it", (
    <p>
      To sign you in, make and check certificates, keep the service working, and answer you when you
      write. We don't sell your data, show ads or use tracking tools.
    </p>
  )],
  ["Companies that help run it", (
    <>
      <ul>
        <li><b>Vercel</b> serves the website.</li>
        <li><b>Render</b> runs the application server.</li>
        <li><b>TiDB Cloud</b> holds the database.</li>
        <li><b>Cloudflare R2</b> stores certificate and ID card files.</li>
        <li><b>Google</b> handles Google sign-in and serves our fonts.</li>
        <li><b>Groq</b> runs the AI Designer. It gets the description you type, not your certificates or lists. Please don't type personal details there.</li>
      </ul>
      <p>These companies may process data outside your country, under their own privacy terms.</p>
    </>
  )],
  ["On your device", (
    <p>
      We keep you signed in using your browser's local storage, for up to 12 hours. Signing out clears
      it. We don't set cookies of our own. Google may set its own on the sign-in pages.
    </p>
  )],
  ["How long we keep it", (
    <>
      <p>
        Data stays until your organisation deletes it or asks us to. In the app you can delete
        certificates, ID cards, bulk lists and designs. An owner can delete the whole organisation, with
        its members and everything it made, on the Team page.
      </p>
      <p>
        Deleting is permanent, and the check page then shows “Not found”. A bulk list and the
        certificates made from it are deleted separately. Copies can remain for a while in our database
        provider's backups and in technical logs. To delete only your own account, write to us.
      </p>
    </>
  )],
  ["Your choices", (
    <p>
      You can ask to see, correct or delete your data by writing to <ContactLink />. We
      reply within 30 days. We may first check that the request is really from
      you.
    </p>
  )],
  ["Children", (
    <p>
      Accounts are for adults. A school or club that adds children's names must have the permission it
      needs from their parents or guardians.
    </p>
  )],
  ["Changes and contact", (
    <p>
      If this policy changes, we update this page and its date. CertifyAI is run by{" "}
      Devansh Choudhary. Write to <ContactLink />. See also our{" "}
      <LegalLink to="/terms">Terms</LegalLink>.
    </p>
  )],
];

const Privacy = () => (
  <LegalPage
    title="Privacy Policy"
    intro="This page says what CertifyAI stores, who can see it, and how to have it removed."
    sections={SECTIONS}
  />
);

export default Privacy;
