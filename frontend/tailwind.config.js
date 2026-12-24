/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["'Schibsted Grotesk'", "system-ui", "sans-serif"],
      },
      colors: {
        brand: { DEFAULT: "#1733A6", dark: "#0E2070", tint: "#E8ECFB" },
        seal: { DEFAULT: "#E23D1F", dark: "#C9301A" },
        ink: "#14151A",
        mute: "#5A5C66",
        line: "#DCDCDF",
        edge: "#8B8D96",
        soft: "#F3F3F3",
        ok: { DEFAULT: "#0B6B45", tint: "#E3F2EA" },
        bad: { DEFAULT: "#A32010", tint: "#FFE9E4" },
        warn: { DEFAULT: "#7A4300", tint: "#FFF1DB" },
      },
    },
  },
  plugins: [],
};
