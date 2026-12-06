import type { Config } from "tailwindcss";

/**
 * Openfund design tokens (openfi.cloud · docs/design/DESIGN_SYSTEM.md in the
 * Openfund repo). Open Bot uses them as named colors; the stock slate,
 * emerald, rose, amber and cyan scales are remapped onto the same palette so
 * no off-brand color can reach the screen.
 */
const mint = { 50: "#effcf6", 100: "#d7fff0", 200: "#b9f5dc", 300: "#a9f0d2", 400: "#82e7bd", 500: "#4fe3a0", 600: "#2fbf86", 700: "#17734f", 800: "#0f4d35", 900: "#0a2e20", 950: "#04140c" };
const ink = { 50: "#f4f8f6", 100: "#f1f3ef", 200: "#d3e2d9", 300: "#b5bebb", 400: "#93a29a", 500: "#84928e", 600: "#4c5852", 700: "#26302b", 800: "#18211c", 900: "#0e1712", 950: "#060808" };
const negative = { 300: "#f2b3a6", 400: "#e89483", 500: "#e0596a", 600: "#c0453e", 700: "#8f2f2b" };
const warning = { 300: "#ecc97f", 400: "#d9a441", 500: "#c48f2c", 600: "#9a6f1f" };

const config: Config = {
  content: ["./src/**/*.{ts,tsx}", "../../packages/ui/src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        obsidian: "#060808",
        surface: { DEFAULT: "#0a100d", raised: "#0e1712", hover: "#121d17" },
        line: { DEFAULT: "#ffffff18", soft: "#ffffff09", strong: "#ffffff2a" },
        ink: { DEFAULT: "#f1f3ef", ...ink },
        muted: "#93a29a",
        paper: "#f1f3ef",
        mint: { DEFAULT: "#82e7bd", strong: "#4fe3a0", ...mint },
        positive: "#2fbf86",
        negative: { DEFAULT: "#e89483", ...negative },
        warning: { DEFAULT: "#d9a441", ...warning },
        info: "#8fb3ff",
        slate: ink,
        emerald: mint,
        green: mint,
        cyan: mint,
        sky: mint,
        teal: mint,
        rose: negative,
        red: negative,
        amber: warning,
        yellow: warning
      },
      fontFamily: {
        sans: ["Ubuntu", "Dastkhat", "system-ui", "sans-serif"],
        persian: ["Dastkhat", "Ubuntu", "Tahoma", "system-ui", "sans-serif"]
      },
      borderRadius: { sm: "6px", md: "8px", lg: "12px", xl: "18px", "2xl": "24px" },
      boxShadow: {
        card: "0 1px 0 #ffffff08 inset, 0 8px 24px -16px #000c",
        glow: "0 8px 30px -10px #82e7bdb3"
      }
    }
  },
  plugins: []
};

export default config;
