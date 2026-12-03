import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  theme: {
    extend: {
      fontFamily: {
        display: ["var(--font-display)", "sans-serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "monospace"]
      },
      colors: {
        pitch: {
          950: "#050914",
          900: "#0A1020",
          800: "#111A30",
          700: "#1B2847"
        },
        lime: {
          electric: "#C6FF00"
        },
        verdict: {
          ignore: "#64748B",
          glance: "#38BDF8",
          watch: "#F59E0B",
          drop: "#FF2A55"
        }
      }
    }
  },
  plugins: []
};

export default config;

