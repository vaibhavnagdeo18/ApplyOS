/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        display: ["'Syne'", "sans-serif"],
        body:    ["'DM Sans'", "sans-serif"],
        mono:    ["'DM Mono'", "monospace"],
        sans:    ["'DM Sans'", "sans-serif"],
        inter:   ["'Inter'", "sans-serif"],
      },
      colors: {
        /* ── Core semantic tokens — dark design system ── */
        bg:          "#0a0a0a",
        surface:     "#111115",
        ink:         "#f0f0f0",
        inkMuted:    "#8b8b99",
        accent:      "#FF5A1F",
        accentDark:  "#cc4818",
        accentLight: "#ff7a4a",
        steel:       "#1a1a1e",
        steelLight:  "#252529",
        /* Landing page extras */
        'bg-dark':     '#0a0a0a',
        'bg-darker':   '#050505',
        'orange-core': '#FF5A1F',
        'orange-glow': 'rgba(255, 90, 31, 0.5)',
        'border-glow': 'rgba(255, 90, 31, 0.2)',
      },
      animation: {
        "fade-up":    "fadeUp 0.7s ease forwards",
        "fade-in":    "fadeIn 0.5s ease forwards",
        "slide-right":"slideRight 0.6s ease forwards",
        float:        "float 6s ease-in-out infinite",
        pulse2:       "pulse2 3s ease-in-out infinite",
        "spin-slow":  "spin 20s linear infinite",
        marquee:      "marquee 30s linear infinite",
        "pulse-glow": "pulseGlow 3s ease-in-out infinite",
        ping:         "ping 1s cubic-bezier(0,0,0.2,1) infinite",
      },
      keyframes: {
        fadeUp: {
          "0%":   { opacity: "0", transform: "translateY(30px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        fadeIn: {
          "0%":   { opacity: "0" },
          "100%": { opacity: "1" },
        },
        slideRight: {
          "0%":   { opacity: "0", transform: "translateX(-20px)" },
          "100%": { opacity: "1", transform: "translateX(0)" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%":      { transform: "translateY(-12px)" },
        },
        pulse2: {
          "0%, 100%": { opacity: "0.6" },
          "50%":      { opacity: "1" },
        },
        marquee: {
          "0%":   { transform: "translateX(0%)" },
          "100%": { transform: "translateX(-50%)" },
        },
        pulseGlow: {
          "0%, 100%": { boxShadow: "0 0 0 0 rgba(249,115,22,0)" },
          "50%":      { boxShadow: "0 0 28px 4px rgba(249,115,22,0.2)" },
        },
        ping: {
          "75%, 100%": { transform: "scale(2)", opacity: "0" },
        },
      },
    },
  },
  plugins: [],
}
