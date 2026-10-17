import type { Config } from "tailwindcss";
import typography from "@tailwindcss/typography";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    // Outils du studio : leurs éditeurs et affichages vivent dans lib/studio/blocs/.
    "./lib/**/*.{ts,tsx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        /* Charte Cartabo (app/globals.css) */
        vert: "rgb(var(--vert) / <alpha-value>)",
        cuir: "rgb(var(--cuir) / <alpha-value>)",
        craie: "rgb(var(--craie) / <alpha-value>)",
        encre: "rgb(var(--encre) / <alpha-value>)",
        ardoise: "rgb(var(--ardoise) / <alpha-value>)",
        sauge: "rgb(var(--sauge) / <alpha-value>)",
        bordure: "rgb(var(--bordure) / <alpha-value>)",
        succes: { DEFAULT: "rgb(var(--succes) / <alpha-value>)", fond: "rgb(var(--succes-fond) / <alpha-value>)", texte: "rgb(var(--succes-texte) / <alpha-value>)" },
        attention: { DEFAULT: "rgb(var(--attention) / <alpha-value>)", fond: "rgb(var(--attention-fond) / <alpha-value>)", texte: "rgb(var(--attention-texte) / <alpha-value>)" },
        erreur: { DEFAULT: "rgb(var(--erreur) / <alpha-value>)", fond: "rgb(var(--erreur-fond) / <alpha-value>)", texte: "rgb(var(--erreur-texte) / <alpha-value>)" },
        info: { DEFAULT: "rgb(var(--info) / <alpha-value>)", fond: "rgb(var(--info-fond) / <alpha-value>)", texte: "rgb(var(--info-texte) / <alpha-value>)" },
        "vert-fonce": "rgb(var(--vert-fonce) / <alpha-value>)",
        /* Modules : `text-mod-notes` pour l'icône, `bg-mod-notes-fond` pour sa pastille */
        mod: {
          notes: "rgb(var(--mod-notes) / <alpha-value>)", "notes-fond": "rgb(var(--mod-notes-fond) / <alpha-value>)",
          absences: "rgb(var(--mod-absences) / <alpha-value>)", "absences-fond": "rgb(var(--mod-absences-fond) / <alpha-value>)",
          cahier: "rgb(var(--mod-cahier) / <alpha-value>)", "cahier-fond": "rgb(var(--mod-cahier-fond) / <alpha-value>)",
          cours: "rgb(var(--mod-cours) / <alpha-value>)", "cours-fond": "rgb(var(--mod-cours-fond) / <alpha-value>)",
          messages: "rgb(var(--mod-messages) / <alpha-value>)", "messages-fond": "rgb(var(--mod-messages-fond) / <alpha-value>)",
          reglages: "rgb(var(--mod-reglages) / <alpha-value>)", "reglages-fond": "rgb(var(--mod-reglages-fond) / <alpha-value>)",
          quiz: "rgb(var(--mod-quiz) / <alpha-value>)", "quiz-fond": "rgb(var(--mod-quiz-fond) / <alpha-value>)",
          liens: "rgb(var(--mod-liens) / <alpha-value>)", "liens-fond": "rgb(var(--mod-liens-fond) / <alpha-value>)",
        },
        /* Nuances Tailwind écrites en dur dans les pages (prévues pour l'ancien
           fond sombre, trop pâles sur blanc) : ramenées aux couleurs d'état. */
        emerald: { 300: "rgb(var(--succes-texte) / <alpha-value>)", 400: "rgb(var(--succes-texte) / <alpha-value>)", 500: "rgb(var(--succes-texte) / <alpha-value>)", 600: "rgb(var(--succes-texte) / <alpha-value>)" },
        amber: { 300: "rgb(var(--attention-texte) / <alpha-value>)", 400: "rgb(var(--attention-texte) / <alpha-value>)", 500: "rgb(var(--attention-texte) / <alpha-value>)", 600: "rgb(var(--attention-texte) / <alpha-value>)" },
        red: { 300: "rgb(var(--erreur-texte) / <alpha-value>)", 400: "rgb(var(--erreur-texte) / <alpha-value>)", 500: "rgb(var(--erreur-texte) / <alpha-value>)", 600: "rgb(var(--erreur-texte) / <alpha-value>)", 700: "rgb(var(--erreur-texte) / <alpha-value>)" },
        sky: { 300: "rgb(var(--info-texte) / <alpha-value>)", 600: "rgb(var(--info-texte) / <alpha-value>)" },
        /* Noms hérités, reliés à la charte */
        space: {
          bg: "rgb(var(--space-bg) / <alpha-value>)",
          deep: "rgb(var(--space-deep) / <alpha-value>)",
          surface: "rgb(var(--space-surface) / <alpha-value>)",
          surface2: "rgb(var(--space-surface2) / <alpha-value>)",
          border: "rgb(var(--space-border) / <alpha-value>)",
          borderlight: "rgb(var(--space-borderlight) / <alpha-value>)",
        },
        neon: {
          cyan: "rgb(var(--neon-cyan) / <alpha-value>)",
          blue: "rgb(var(--neon-blue) / <alpha-value>)",
          violet: "rgb(var(--neon-violet) / <alpha-value>)",
          pink: "rgb(var(--neon-pink) / <alpha-value>)",
        },
        ink: {
          primary: "rgb(var(--ink-primary) / <alpha-value>)",
          secondary: "rgb(var(--ink-secondary) / <alpha-value>)",
          muted: "rgb(var(--ink-muted) / <alpha-value>)",
        },
        accent: {
          fg: "rgb(var(--accent-fg) / <alpha-value>)",
        },
        /* Couleurs arcade : Technologie=ambre, SNT=cyan, NSI=magenta */
        techno: "rgb(var(--arcade-techno) / <alpha-value>)",
        snt: "rgb(var(--arcade-snt) / <alpha-value>)",
        nsi: "rgb(var(--arcade-nsi) / <alpha-value>)",
        "techno-txt": "rgb(var(--techno-txt) / <alpha-value>)",
        "snt-txt": "rgb(var(--snt-txt) / <alpha-value>)",
        "nsi-txt": "rgb(var(--nsi-txt) / <alpha-value>)",
      },
      fontFamily: {
        heading: ["var(--font-heading)", "system-ui", "sans-serif"],
        sans: ["var(--font-body)", "system-ui", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
      },
      boxShadow: {
        /* Pas d'ombre, sauf sous les éléments flottants (menu, palette, toast). */
        flottante: "var(--ombre-flottante)",
        card: "none",
        "glow-cyan": "none",
        "glow-violet": "none",
        "glow-soft": "none",
        "arcade-sm": "none",
        "arcade": "none",
        "arcade-lg": "none",
      },
      keyframes: {
        "blink": { "50%": { opacity: "0" } },
        "fade-in-up": {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "pop-in": {
          "0%": { opacity: "0", transform: "scale(0.85)" },
          "60%": { opacity: "1", transform: "scale(1.05)" },
          "100%": { opacity: "1", transform: "scale(1)" },
        },
        "glow-pulse": {
          "0%, 100%": { opacity: "0.55" },
          "50%": { opacity: "1" },
        },
        "twinkle": {
          "0%, 100%": { opacity: "0.2" },
          "50%": { opacity: "0.9" },
        },
        "shake-screen": {
          "0%, 100%": { transform: "translateX(0)" },
          "10%, 30%, 50%, 70%, 90%": { transform: "translateX(-6px) rotate(-0.5deg)" },
          "20%, 40%, 60%, 80%": { transform: "translateX(6px) rotate(0.5deg)" },
        },
        "wiggle": {
          "0%, 100%": { transform: "rotate(-8deg)" },
          "50%": { transform: "rotate(8deg)" },
        },
      },
      animation: {
        "blink": "blink 1s steps(2) infinite",
        "fade-in-up": "fade-in-up 0.45s ease-out both",
        "pop-in": "pop-in 0.4s cubic-bezier(0.34,1.56,0.64,1) both",
        "glow-pulse": "glow-pulse 2.4s ease-in-out infinite",
        "twinkle": "twinkle 4s ease-in-out infinite",
        "shake-screen": "shake-screen 0.5s ease-in-out 1",
        "wiggle": "wiggle 0.6s ease-in-out infinite",
      },
    },
  },
  plugins: [typography],
};

export default config;
