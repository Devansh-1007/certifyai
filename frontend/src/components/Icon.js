const PATHS = {
  home: <path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" />,
  certificate: (
    <>
      <rect x="3" y="4" width="18" height="13" rx="1.5" />
      <path d="M7 8h10M7 12h5M15 19l-.5 3 2-1 2 1-.5-3" />
      <circle cx="16.5" cy="16.5" r="2.5" />
    </>
  ),
  bulk: <path d="M4 6h16M4 12h16M4 18h10M18 16v5M15.5 18.5h5" />,
  id: (
    <>
      <rect x="5" y="3" width="14" height="18" rx="2" />
      <circle cx="12" cy="10" r="2.5" />
      <path d="M8.5 17c.8-2 6.2-2 7 0" />
    </>
  ),
  designer: <path d="M4 20l11-11M13 5l6 6M17 3v3M20.5 6.5h-3M5 5v3M6.5 6.5h-3" />,
  template: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="1.5" />
      <path d="M3 9h18M9 9v11" />
    </>
  ),
  batch: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7v5l3.5 2" />
    </>
  ),
  team: (
    <>
      <circle cx="9" cy="8.5" r="3" />
      <path d="M3.5 19c.8-4.5 10.2-4.5 11 0M16 6a3 3 0 010 5.5M17.5 14.5c1.800.6 2.700 2 3 4.5" />
    </>
  ),
  console: <path d="M4 19V9M10 19V5M16 19v-7M21 19H3" />,
  plus: <path d="M12 5v14M5 12h14" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  alert: <path d="M12 6v8M12 18v.01" />,
};

const Icon = ({ name, size = 20, className = "" }) => (
  <svg
    aria-hidden="true"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={`shrink-0 ${className}`}
  >
    {PATHS[name]}
  </svg>
);

export default Icon;
