export const Logo = ({ className = "" }) => (
  <span className={`inline-flex items-center gap-2.5 text-xl font-extrabold ${className}`}>
    <svg aria-hidden="true" width="26" height="26" viewBox="0 0 26 26" className="shrink-0">
      <circle cx="13" cy="13" r="13" fill="#E23D1F" />
      <path d="M8 13.3l3.4 3.4L18.2 10" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
    CertifyAI
  </span>
);

const POINTS = 288;
const ROSETTE = Array.from({ length: 22 }, (_, i) =>
  Array.from({ length: POINTS + 1 }, (_, p) => {
    const t = (p / POINTS) * Math.PI * 2;
    const r = 255 + (20 + i * 5.5) * Math.sin(12 * t + i * 0.16);
    return `${p ? "L" : "M"}${(400 + r * Math.cos(t)).toFixed(1)} ${(400 + r * Math.sin(t)).toFixed(1)}`;
  }).join("")
).join("");

/** Security-print line pattern for the blue panels. */
export const Rosette = ({ className = "" }) => (
  <svg aria-hidden="true" viewBox="0 0 800 800" className={`pointer-events-none absolute opacity-40 ${className}`}>
    <path d={ROSETTE} fill="none" stroke="#8FA4F5" strokeWidth=".8" />
  </svg>
);
