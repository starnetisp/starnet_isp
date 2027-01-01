import type { Config } from 'tailwindcss'
import colors from 'tailwindcss/colors'

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/lib/**/*.{js,ts}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // v2: slate-tinted neutrals so every `gray-*` utility matches the navy shell
        // 50–300 are variables so light mode can be warm cream; paper and dark mode stay slate
        gray:       {
          ...colors.slate,
          50:  'rgb(var(--g50) / <alpha-value>)',
          100: 'rgb(var(--g100) / <alpha-value>)',
          200: 'rgb(var(--g200) / <alpha-value>)',
          300: 'rgb(var(--g300) / <alpha-value>)',
        },
        brandNavy:  '#0B1220',
        brandRed:   '#E31837',
        brandDark:  '#1A1A1A',
        brandGray:  '#F8FAFC',
        darkBg:     '#0F172A',  // slate-900 — page background
        darkCard:   '#1E293B',  // slate-800 — sidebar, cards
        darkBorder: '#334155',  // slate-700 — borders
        darkHover:  '#293548',  // slightly lighter card for hover states
      },
      // only bg-white follows the theme; text-white on red and navy stays white
      backgroundColor: { white: 'rgb(var(--surface) / <alpha-value>)' },
      fontFamily: {
        sans: ['var(--font-inter)', 'var(--font-bengali)', 'Inter', 'Noto Sans Bengali', 'sans-serif'],
      },
      backgroundImage: {
        'gradient-brand': 'linear-gradient(135deg, #E31837 0%, #b91c1c 100%)',
      },
      boxShadow: {
        'brand': '0 10px 30px -10px rgba(227, 24, 55, 0.55)',
        'card':  '0 1px 2px rgba(15,23,42,0.04), 0 8px 24px -12px rgba(15,23,42,0.12)',
        'md':    '0 2px 4px -2px rgba(15,23,42,0.06), 0 8px 20px -10px rgba(15,23,42,0.14)',
        'lg':    '0 4px 8px -4px rgba(15,23,42,0.06), 0 16px 36px -16px rgba(15,23,42,0.18)',
        'xl':    '0 8px 16px -8px rgba(15,23,42,0.10), 0 28px 56px -24px rgba(15,23,42,0.28)',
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
