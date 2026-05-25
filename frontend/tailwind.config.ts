import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,css}',
    './components/**/*.{js,ts,jsx,tsx}'
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'gemini-black': '#0a0a0a',
        'gemini-surface': '#141414',
        'gemini-elevated': '#1c1c1c',
        'gemini-line': '#2a2a2a',
        'gemini-orange': '#f97316',
        'gemini-orange-light': '#fb923c',
        'gemini-orange-muted': '#fdba74'
      },
      boxShadow: {
        glow: '0 0 120px rgba(251, 146, 60, 0.2)',
        pill: '0 4px 24px rgba(0, 0, 0, 0.5)'
      },
      backgroundImage: {
        'gemini-glow':
          'radial-gradient(ellipse 80% 50% at 50% 38%, rgba(251, 146, 60, 0.16) 0%, rgba(249, 115, 22, 0.05) 45%, transparent 72%)'
      }
    }
  },
  plugins: []
};

export default config;
