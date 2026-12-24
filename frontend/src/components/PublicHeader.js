import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Logo } from "./Brand";

const PublicHeader = ({ onBlue = false }) => {
  const { isAuthed } = useAuth();
  const link = `inline-flex min-h-[44px] items-center font-semibold underline-offset-4 hover:underline ${
    onBlue ? "text-white" : "text-brand"
  }`;
  return (
    <header className={`relative ${onBlue ? "" : "border-b border-line"}`}>
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link to="/">
          <Logo />
        </Link>
        <nav aria-label="Main" className="flex items-center gap-6">
          {isAuthed ? (
            <Link to="/dashboard" className={link}>Dashboard</Link>
          ) : (
            <>
              <Link to="/login" className={link}>Sign in</Link>
              <Link to="/signup" className={`${link} max-sm:hidden`}>Start free</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
};

export default PublicHeader;
