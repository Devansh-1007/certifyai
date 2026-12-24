import { useEffect } from "react";
import { useLocation } from "react-router-dom";

const HOME = "CertifyAI: certificates anyone can check";
const TITLES = {
  "/login": "Sign in",
  "/signup": "Create an organisation",
  "/privacy": "Privacy Policy",
  "/terms": "Terms of Use",
  "/dashboard": "Dashboard",
  "/generate-certificate": "New certificate",
  "/certificates": "Certificates",
  "/bulk": "Bulk issue",
  "/batch-jobs": "Batch jobs",
  "/generate-id": "New ID card",
  "/id-cards": "ID cards",
  "/templates": "Templates",
  "/designer": "AI Designer",
  "/team": "Team",
  "/admin": "Console",
};

const titleFor = (pathname) => {
  const path = pathname.replace(/(.)\/+$/, "$1");
  if (path === "/") return HOME;
  const page = path.startsWith("/verify/") ? "Check a certificate" : TITLES[path] || "Page not found";
  return `${page} | CertifyAI`;
};

/** Names the browser tab after the page on screen. */
const PageTitle = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = titleFor(pathname);
  }, [pathname]);
  return null;
};

export default PageTitle;
