/**
 * StarNet Business OS — Enterprise Design Token System
 *
 * Single source of truth for colors, shadows, borders, and other design elements.
 * Inspired by Stripe, Linear, Vercel, and Cloudflare design systems.
 *
 * Brand Identity: Red + Black + White
 * Philosophy: Clarity, Hierarchy, Consistency, Professionalism
 */

// ══════════════════════════════════════════════════════════════════════════════
// BRAND COLORS (Locked, Immutable)
// ══════════════════════════════════════════════════════════════════════════════

export const BRAND = {
  red:   '#E31837',  // Primary action, active states, critical alerts
  dark:  '#1A1A1A',  // Typography, emphasis (dark mode light text)
  white: '#FFFFFF',  // Surfaces, text on dark
} as const;

// ══════════════════════════════════════════════════════════════════════════════
// DARK MODE PALETTE
// ══════════════════════════════════════════════════════════════════════════════

export const DARK_MODE = {
  bg:      '#0F172A',  // slate-900 — page background (premium dark)
  card:    '#1E293B',  // slate-800 — sidebar, cards, surfaces
  border:  '#334155',  // slate-700 — dividers, subtle borders
  hover:   '#293548',  // Slightly lighter for hover states
  overlay: 'rgba(0, 0, 0, 0.5)',
} as const;

// ══════════════════════════════════════════════════════════════════════════════
// LIGHT MODE PALETTE (Tailwind defaults, referenced for clarity)
// ══════════════════════════════════════════════════════════════════════════════

export const LIGHT_MODE = {
  bg:      '#FFFFFF',  // white
  surface: '#F9FAFB',  // gray-50
  subtle:  '#F3F4F6',  // gray-100
  border:  '#E5E7EB',  // gray-200
  hover:   '#F3F4F6',  // gray-100 hover
  overlay: 'rgba(0, 0, 0, 0.5)',
} as const;

// ══════════════════════════════════════════════════════════════════════════════
// SEMANTIC STATUS COLORS
// ══════════════════════════════════════════════════════════════════════════════

export const SEMANTIC_COLORS = {
  // SUCCESS — positive actions, confirmations, active states
  success: {
    light: {
      bg:   'bg-emerald-50',
      text: 'text-emerald-700',
      icon: 'text-emerald-600',
      ring: 'ring-emerald-300',
      border: 'border-emerald-200',
    },
    dark: {
      bg:   'dark:bg-emerald-900/20',
      text: 'dark:text-emerald-400',
      icon: 'dark:text-emerald-500',
      ring: 'dark:ring-emerald-800',
      border: 'dark:border-emerald-800',
    },
  },

  // WARNING — pending, suspended, caution states
  warning: {
    light: {
      bg:   'bg-amber-50',
      text: 'text-amber-700',
      icon: 'text-amber-600',
      ring: 'ring-amber-300',
      border: 'border-amber-200',
    },
    dark: {
      bg:   'dark:bg-amber-900/30',
      text: 'dark:text-amber-400',
      icon: 'dark:text-amber-500',
      ring: 'dark:ring-amber-800',
      border: 'dark:border-amber-800',
    },
  },

  // DANGER — errors, unpaid, critical states
  danger: {
    light: {
      bg:   'bg-red-50',
      text: 'text-red-700',
      icon: 'text-red-600',
      ring: 'ring-red-300',
      border: 'border-red-200',
    },
    dark: {
      bg:   'dark:bg-red-900/30',
      text: 'dark:text-red-400',
      icon: 'dark:text-red-500',
      ring: 'dark:ring-red-800',
      border: 'dark:border-red-800',
    },
  },

  // INFO — informational, pending, processing states
  info: {
    light: {
      bg:   'bg-blue-50',
      text: 'text-blue-700',
      icon: 'text-blue-600',
      ring: 'ring-blue-300',
      border: 'border-blue-200',
    },
    dark: {
      bg:   'dark:bg-blue-900/30',
      text: 'dark:text-blue-400',
      icon: 'dark:text-blue-500',
      ring: 'dark:ring-blue-800',
      border: 'dark:border-blue-800',
    },
  },

  // NEUTRAL — inactive, cancelled, disabled states
  neutral: {
    light: {
      bg:   'bg-gray-100',
      text: 'text-gray-600',
      icon: 'text-gray-500',
      ring: 'ring-gray-300',
      border: 'border-gray-200',
    },
    dark: {
      bg:   'dark:bg-gray-700',
      text: 'dark:text-gray-300',
      icon: 'dark:text-gray-400',
      ring: 'dark:ring-gray-600',
      border: 'dark:border-gray-600',
    },
  },
} as const;

// ══════════════════════════════════════════════════════════════════════════════
// STATUS BADGE COLORS (Complete mapping)
// ══════════════════════════════════════════════════════════════════════════════

export const STATUS_BADGES = {
  active:    SEMANTIC_COLORS.success,
  inactive:  SEMANTIC_COLORS.neutral,
  suspended: SEMANTIC_COLORS.warning,
  paid:      SEMANTIC_COLORS.success,
  unpaid:    SEMANTIC_COLORS.info,
  overdue:   SEMANTIC_COLORS.danger,
  cancelled: SEMANTIC_COLORS.neutral,
} as const;

// ══════════════════════════════════════════════════════════════════════════════
// PAYMENT METHOD COLORS (Complete, with dark mode)
// ══════════════════════════════════════════════════════════════════════════════

export const PAYMENT_METHODS = {
  cash: {
    light: {
      bg:   'bg-emerald-100',
      text: 'text-emerald-700',
    },
    dark: {
      bg:   'dark:bg-emerald-900/20',
      text: 'dark:text-emerald-400',
    },
  },
  bkash: {
    light: {
      bg:   'bg-pink-100',
      text: 'text-pink-700',
    },
    dark: {
      bg:   'dark:bg-pink-900/20',
      text: 'dark:text-pink-400',
    },
  },
  nagad: {
    light: {
      bg:   'bg-orange-100',
      text: 'text-orange-700',
    },
    dark: {
      bg:   'dark:bg-orange-900/20',
      text: 'dark:text-orange-400',
    },
  },
  bank: {
    light: {
      bg:   'bg-blue-100',
      text: 'text-blue-700',
    },
    dark: {
      bg:   'dark:bg-blue-900/30',
      text: 'dark:text-blue-400',
    },
  },
} as const;

// ══════════════════════════════════════════════════════════════════════════════
// ACTION COLORS (For activity logs, audit trails)
// ══════════════════════════════════════════════════════════════════════════════

export const ACTIONS = {
  create:  'text-emerald-600 dark:text-emerald-400',
  update:  'text-blue-600 dark:text-blue-400',
  delete:  'text-red-600 dark:text-red-400',
  payment: 'text-purple-600 dark:text-purple-400',
  login:   'text-amber-600 dark:text-amber-400',
  system:  'text-gray-500 dark:text-gray-400',
} as const;

// ══════════════════════════════════════════════════════════════════════════════
// CHART COLORS
// ══════════════════════════════════════════════════════════════════════════════

export const CHARTS = {
  revenue:    'rgba(227, 24, 55, 0.8)',    // brandRed with transparency
  gridDark:   'rgba(255, 255, 255, 0.05)',
  gridLight:  'rgba(0, 0, 0, 0.05)',
  ticksDark:  '#9CA3AF',                   // gray-400
  ticksLight: '#6B7280',                   // gray-500
} as const;

// ══════════════════════════════════════════════════════════════════════════════
// LOGO CONTAINER STYLES
// ══════════════════════════════════════════════════════════════════════════════

export const LOGO_CONTAINERS = {
  light:    'bg-white/95 border-2 border-red-200/50 rounded-2xl p-3',
  dark:     'bg-white/95 border-2 border-gray-300/50 rounded-2xl p-3',
  gradient: 'bg-gradient-to-br from-brandRed to-red-700 rounded-2xl p-4',
  'premium-dark': 'bg-white/90 rounded-2xl p-4 shadow-xl shadow-white/20 backdrop-blur-sm',
  none:     '',
} as const;

// ══════════════════════════════════════════════════════════════════════════════
// PREMIUM UI VARIANTS (Enterprise Design System)
// ══════════════════════════════════════════════════════════════════════════════

export const PREMIUM_SURFACES = {
  headerDark: 'bg-gradient-to-br from-slate-800 via-slate-800 to-slate-900 dark:from-slate-900 dark:to-slate-950',
  headerLight: 'bg-white/80 dark:bg-slate-800/80 backdrop-blur-md border-b border-gray-200 dark:border-gray-700',
  cardPrimary: 'bg-white dark:bg-[#151f32] rounded-2xl border border-gray-200/80 dark:border-white/[0.07] shadow-card',
  cardSecondary: 'bg-gray-50 dark:bg-slate-700/50 rounded-xl shadow-sm',
  pageBackground: 'bg-gradient-to-br from-slate-50 via-white to-slate-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-900',
} as const;

export const PREMIUM_DEPTH = {
  shallow: 'shadow-sm shadow-gray-200/50 dark:shadow-black/10',
  medium: 'shadow-md shadow-gray-300/40 dark:shadow-black/20',
  deep: 'shadow-lg shadow-gray-400/30 dark:shadow-black/30',
  elevated: 'shadow-xl shadow-gray-400/20 dark:shadow-black/40',
} as const;

export const PREMIUM_EFFECTS = {
  blurSmall: 'backdrop-blur-sm',
  blurMedium: 'backdrop-blur-md',
  blurLarge: 'backdrop-blur-lg',
  glassEffect: 'bg-white/80 dark:bg-slate-800/80 backdrop-blur-md',
  overlayLight: 'bg-black/30 backdrop-blur-sm',
  overlayDark: 'bg-black/50 backdrop-blur-md',
} as const;

export const PREMIUM_TRANSITIONS = {
  smooth: 'transition-all duration-300 ease-in-out',
  smoothFast: 'transition-all duration-200 ease-out',
  smoothSlow: 'transition-all duration-500 ease-in-out',
} as const;

// ══════════════════════════════════════════════════════════════════════════════
// BUTTON STYLES
// ══════════════════════════════════════════════════════════════════════════════

export const BUTTONS = {
  primary: 'px-4 py-2.5 rounded-xl bg-brandRed hover:bg-red-700 active:bg-red-800 text-white text-sm font-bold transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm',
  secondary: 'px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 text-sm font-bold transition-all duration-200',
  danger: 'px-4 py-2.5 rounded-xl bg-red-50 hover:bg-red-100 dark:bg-red-900/20 dark:hover:bg-red-900/40 text-red-600 dark:text-red-400 text-sm font-bold transition-all duration-200',
} as const;

// ══════════════════════════════════════════════════════════════════════════════
// FORM STYLES
// ══════════════════════════════════════════════════════════════════════════════

export const FORMS = {
  label: 'block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1 uppercase tracking-wide',
  input: 'w-full px-3 py-2.5 rounded-xl bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-sm text-gray-800 dark:text-gray-100 font-medium focus:outline-none focus:ring-2 focus:ring-brandRed focus:border-transparent placeholder-gray-400 dark:placeholder-gray-500 transition',
} as const;

// ══════════════════════════════════════════════════════════════════════════════
// SHADOWS
// ══════════════════════════════════════════════════════════════════════════════

export const SHADOWS = {
  brand: '0 4px 24px -4px rgba(227, 24, 55, 0.35)',
  card:  '0 1px 3px 0 rgba(0,0,0,0.07), 0 1px 2px -1px rgba(0,0,0,0.07)',
  elevation: {
    sm: '0 1px 2px 0 rgba(0,0,0,0.05)',
    md: '0 4px 6px -1px rgba(0,0,0,0.1)',
    lg: '0 10px 15px -3px rgba(0,0,0,0.1)',
    xl: '0 20px 25px -5px rgba(0,0,0,0.1)',
  },
} as const;

// ══════════════════════════════════════════════════════════════════════════════
// GRADIENTS
// ══════════════════════════════════════════════════════════════════════════════

export const GRADIENTS = {
  brand: 'linear-gradient(135deg, #E31837 0%, #b91c1c 100%)',
  loginBg: 'linear-gradient(to bottom right, #f8fafc, #ffffff, #fef2f2)',
  loginBgDark: 'linear-gradient(to bottom right, #0f172a, #0f172a, #1e293b)',
} as const;

// ══════════════════════════════════════════════════════════════════════════════
// ANIMATIONS
// ══════════════════════════════════════════════════════════════════════════════

export const ANIMATIONS = {
  fadeIn:  'animation: fadeIn 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
  slideIn: 'animation: slideIn 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
} as const;

// ══════════════════════════════════════════════════════════════════════════════
// TYPOGRAPHY
// ══════════════════════════════════════════════════════════════════════════════

export const TYPOGRAPHY = {
  heading: {
    light: 'text-brandDark',
    dark:  'dark:text-white',
  },
  body: {
    light: 'text-gray-700',
    dark:  'dark:text-gray-100',
  },
  secondary: {
    light: 'text-gray-600',
    dark:  'dark:text-gray-300',
  },
  tertiary: {
    light: 'text-gray-500',
    dark:  'dark:text-gray-400',
  },
  disabled: {
    light: 'text-gray-400',
    dark:  'dark:text-gray-500',
  },
} as const;

// ══════════════════════════════════════════════════════════════════════════════
// BORDERS
// ══════════════════════════════════════════════════════════════════════════════

export const BORDERS = {
  light: {
    primary:   'border-gray-200',
    secondary: 'border-gray-100',
    subtle:    'border-gray-50',
  },
  dark: {
    primary:   'dark:border-gray-700',
    secondary: 'dark:border-gray-600',
    subtle:    'dark:border-gray-800',
  },
} as const;

// ══════════════════════════════════════════════════════════════════════════════
// COLOR RATIO COMPLIANCE (Premium Enterprise Design)
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Design Ratio Target:
 * - 70% Surface (whites, grays, neutrals)
 * - 20% Typography (blacks, grays)
 * - 10% Brand Red (primary actions, alerts)
 *
 * This maintains professional, premium appearance while
 * preserving strong brand identity. Inspired by:
 * - Stripe (clean, premium fintech)
 * - Linear (minimal, focused)
 * - Vercel (modern, tech-forward)
 * - Cloudflare (enterprise, professional)
 */

export const DESIGN_RATIOS = {
  surface:  0.70,  // Backgrounds, cards, surfaces
  typography: 0.20,  // Text, headers, labels
  brand:    0.10,  // Primary color, actions, highlights
} as const;

// ══════════════════════════════════════════════════════════════════════════════
// ACCESSIBILITY
// ══════════════════════════════════════════════════════════════════════════════

export const ACCESSIBILITY = {
  contrastRatios: {
    wcagAA: '4.5:1',    // Standard text
    wcagAALarge: '3:1', // Large text (18pt+)
    wcagAAA: '7:1',     // Enhanced contrast
  },
  minTouchTarget: '44px',  // Mobile touch target
  focusIndicator: 'ring-2 ring-offset-2 ring-brandRed',
} as const;

// ══════════════════════════════════════════════════════════════════════════════
// Export all tokens for global use
// ══════════════════════════════════════════════════════════════════════════════

export const DESIGN_TOKENS = {
  BRAND,
  DARK_MODE,
  LIGHT_MODE,
  SEMANTIC_COLORS,
  STATUS_BADGES,
  PAYMENT_METHODS,
  ACTIONS,
  CHARTS,
  LOGO_CONTAINERS,
  BUTTONS,
  FORMS,
  SHADOWS,
  GRADIENTS,
  ANIMATIONS,
  TYPOGRAPHY,
  BORDERS,
  DESIGN_RATIOS,
  ACCESSIBILITY,
} as const;

export default DESIGN_TOKENS;
