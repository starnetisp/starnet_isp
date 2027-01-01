import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brandRed:   '#E31837',
        brandDark:  '#1A1A1A',
        brandGray:  '#F8FAFC',
        darkBg:     '#0F172A',  // slate-900 — page background
        darkCard:   '#1E293B',  // slate-800 — sidebar, cards
        darkBorder: '#334155',  // slate-700 — borders
        darkHover:  '#293548',  // slightly lighter card for hover states
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'var(--font-bengali)', 'Inter', 'Noto Sans Bengali', 'sans-serif'],
      },
      backgroundImage: {
        'gradient-brand': 'linear-gradient(135deg, #E31837 0%, #b91c1c 100%)',
      },
      boxShadow: {
        'brand': '0 4px 24px -4px rgba(227, 24, 55, 0.35)',
        'card':  '0 1px 3px 0 rgba(0,0,0,0.07), 0 1px 2px -1px rgba(0,0,0,0.07)',
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.5rem',
      },
      animation: {
        'fade-in': 'fadeIn 0.4s cubic-bezier(0.4,0,0.2,1)',
        'slide-in': 'slideIn 0.3s cubic-bezier(0.4,0,0.2,1)',
      },
      keyframes: {
        fadeIn: {
          '0%':   { opacity: '0', transform: 'translateY(12px)', willChange: 'opacity, transform' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideIn: {
          '0%':   { opacity: '0', transform: 'translateX(-16px)', willChange: 'opacity, transform' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
      },
    },
  },
  plugins: [],
}

export default config
