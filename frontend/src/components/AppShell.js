import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Logo } from "./Brand";
import Icon from "./Icon";

const HOME = ["/dashboard", "Dashboard", "home"];
const GROUPS = [
  ["Create", [
    ["/generate-certificate", "Certificate", "certificate"],
    ["/bulk", "Bulk issue", "bulk"],
    ["/generate-id", "ID card", "id"],
    ["/designer", "AI Designer", "designer"],
  ]],
  ["Records", [
    ["/certificates", "Certificates", "certificate"],
    ["/id-cards", "ID cards", "id"],
    ["/templates", "Templates", "template"],
    ["/batch-jobs", "Batch jobs", "batch"],
  ]],
];
const TEAM = ["/team", "Team", "team"];
const CONSOLE = ["/admin", "Console", "console"];

const Item = ({ to, label, icon }) => (
  <NavLink
    to={to}
    className={({ isActive }) =>
      `flex min-h-[42px] items-center gap-3 rounded-md px-3 ${
        isActive ? "bg-brand font-bold text-white" : "font-medium text-ink hover:bg-line/70"
      }`
    }
  >
    <Icon name={icon} />
    {label}
  </NavLink>
);

const Menu = () => {
  const { user, org, role, canAdminister, canUseConsole, logout } = useAuth();
  const navigate = useNavigate();
  const admin = [canAdminister && TEAM, canUseConsole && CONSOLE].filter(Boolean);
  return (
    <>
      <Item to={HOME[0]} label={HOME[1]} icon={HOME[2]} />
      {[...GROUPS, ...(admin.length ? [["Admin", admin]] : [])].map(([title, items]) => (
        <div key={title}>
          <p className="px-3 pb-1 pt-4 text-sm font-semibold text-mute">{title}</p>
          {items.map(([to, label, icon]) => (
            <Item key={to} to={to} label={label} icon={icon} />
          ))}
        </div>
      ))}
      <div className="mt-auto px-3 pt-6">
        <p className="truncate font-bold">{org?.NAME || "Organisation"}</p>
        <p className="truncate text-sm text-mute" title={user?.EMAIL}>
          {user?.FULL_NAME || user?.EMAIL}, {role}
        </p>
        <button
          type="button"
          onClick={() => {
            logout();
            navigate("/");
          }}
          className="min-h-[44px] font-semibold text-brand underline-offset-4 hover:underline"
        >
          Sign out
        </button>
      </div>
    </>
  );
};

const Tab = ({ to, label, icon, primary }) => (
  <NavLink
    to={to}
    className={({ isActive }) =>
      `flex flex-1 flex-col items-center justify-end gap-1 py-2 ${
        isActive || primary ? "font-bold text-brand" : "font-medium text-mute"
      }`
    }
  >
    {primary ? (
      <span className="grid h-8 w-12 place-items-center rounded-lg bg-brand text-white">
        <Icon name={icon} size={22} />
      </span>
    ) : (
      <Icon name={icon} size={24} />
    )}
    {label}
  </NavLink>
);

/** Signed-in layout: side menu on wide screens, bottom bar on phones. */
const AppShell = () => {
  const { org } = useAuth();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [pathname]);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", close);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", close);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <div className="lg:flex">
      <a href="#main" className="sr-only z-50 bg-white p-3 focus:not-sr-only focus:fixed">
        Skip to content
      </a>
      <nav
        aria-label="Main"
        className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col overflow-y-auto bg-soft px-3.5 py-5 lg:flex"
      >
        <Link to="/" className="mb-4 px-2.5">
          <Logo />
        </Link>
        <Menu />
      </nav>

      <header className="flex items-center justify-between gap-4 border-b border-line px-4 py-3 lg:hidden">
        <Link to="/">
          <Logo />
        </Link>
        <span className="truncate text-sm text-mute">{org?.NAME}</span>
      </header>

      <main id="main" className="mx-auto w-full min-w-0 max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:py-9">
        <Outlet />
      </main>

      {open && (
        <nav
          aria-label="All pages"
          className="fixed inset-0 z-30 flex flex-col overflow-y-auto bg-white px-4 pb-28 pt-4 lg:hidden"
        >
          <Menu />
        </nav>
      )}
      <nav
        aria-label="Shortcuts"
        className="fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-white px-1 pb-[env(safe-area-inset-bottom)] text-[13px] leading-tight lg:hidden"
      >
        <Tab to="/dashboard" label="Home" icon="home" />
        <Tab to="/certificates" label="Records" icon="certificate" />
        <Tab to="/generate-certificate" label="Create" icon="plus" primary />
        <Tab to="/designer" label="Designer" icon="designer" />
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className={`flex flex-1 flex-col items-center justify-end gap-1 py-2 ${open ? "font-bold text-brand" : "font-medium text-mute"}`}
        >
          <Icon name={open ? "close" : "menu"} size={24} />
          {open ? "Close" : "More"}
        </button>
      </nav>
    </div>
  );
};

export default AppShell;
