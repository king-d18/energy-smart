import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        surface: "#060816",
        panel: "rgba(11, 18, 36, 0.7)",
        ink: "#eef2ff",
        muted: "#8b9bb7",
        accent: {
          blue: "#69a9ff",
          teal: "#5de4c7",
          amber: "#f5c26b",
          red: "#ff6f7d",
        },
      },
      boxShadow: {
        glass: "0 24px 80px rgba(15, 23, 42, 0.45)",
        glow: "0 0 0 1px rgba(255,255,255,0.06), 0 20px 60px rgba(82, 146, 255, 0.15)",
      },
      backgroundImage: {
        hero: "radial-gradient(circle at top left, rgba(91, 155, 255, 0.22), transparent 38%), radial-gradient(circle at top right, rgba(93, 228, 199, 0.18), transparent 34%), linear-gradient(180deg, #02040a 0%, #07101f 38%, #030712 100%)",
      },
      animation: {
        aurora: "aurora 12s ease-in-out infinite",
        float: "float 6s ease-in-out infinite",
        scan: "scan 8s linear infinite",
      },
      keyframes: {
        aurora: {
          "0%, 100%": { transform: "translate3d(0, 0, 0) scale(1)" },
          "50%": { transform: "translate3d(2%, -2%, 0) scale(1.03)" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-10px)" },
        },
        scan: {
          "0%": { transform: "translateX(-120%)" },
          "100%": { transform: "translateX(140%)" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
