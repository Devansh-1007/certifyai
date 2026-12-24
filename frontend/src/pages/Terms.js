import LegalPage, { ContactLink, LegalLink } from "../components/LegalPage";

const SECTIONS = [
  ["Your account", (
    <>
      <p>
        You must be an adult and allowed to act for the organisation you create. Give correct details,
        keep your password private, and tell us if someone else gets into your account.
      </p>
      <p>
        People who sign up with your organisation's work email domain can join it automatically. Owners
        and admins decide who stays, and are responsible for what their members issue.
      </p>
    </>
  )],
  ["What you may not do", (
    <ul>
      <li>Issue a false certificate, or one in the name of an organisation you don't represent.</li>
      <li>Make ID cards that pass for government or police ID.</li>
      <li>Add people's details without the right to use them.</li>
      <li>Break the law, attack the service, or try to reach another organisation's data.</li>
    </ul>
  )],
  ["Your content", (
    <p>
      Your names, lists, designs and certificates stay yours. You let us store and process them only to
      run the service, and to show the public check page for each certificate and ID card.
    </p>
  )],
  ["What “Genuine” means", (
    <p>
      The check page confirms that a certificate matches the record its issuer made here. It doesn't
      prove who the issuer is, or that what the certificate says is true. We don't check issuers or
      their claims.
    </p>
  )],
  ["AI designs", (
    <p>AI can make mistakes. Check a design before you issue with it, and don't copy someone else's logo or brand.</p>
  )],
  ["Price and availability", (
    <p>
      CertifyAI is free today. If that changes, we will say so before charging anyone. The service can be
      slow, stop for a while, or lose data, so keep your own copies of important certificates.
    </p>
  )],
  ["Suspending or closing", (
    <p>
      We may suspend an account or revoke certificates that break these terms. You can stop at any time.
      An owner can delete the organisation on the Team page. Its certificates can then no longer be
      checked.
    </p>
  )],
  ["Our responsibility", (
    <p>
      The service is provided as it is, without guarantees. As far as the law allows, we are not
      responsible for losses that come from using it or from relying on a certificate. Nothing here
      takes away rights the law gives you.
    </p>
  )],
  ["Law, changes and contact", (
    <p>
      These terms follow the laws of India. If they change, we
      update this page and its date. CertifyAI is run by Devansh Choudhary.
      Write to <ContactLink />. Our <LegalLink to="/privacy">Privacy Policy</LegalLink>{" "}
      explains how we handle data.
    </p>
  )],
];

const Terms = () => (
  <LegalPage
    title="Terms of Use"
    intro="By creating an account or using CertifyAI, you agree to these terms."
    sections={SECTIONS}
  />
);

export default Terms;
