import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        'emerald-brand': 'rgb(var(--eh-emerald-rgb) / <alpha-value>)',
        'emerald-deep': 'rgb(var(--eh-emerald-deep-rgb) / <alpha-value>)',
        'navy-brand': 'rgb(var(--eh-navy-rgb) / <alpha-value>)',
        'ivory-brand': 'rgb(var(--eh-ivory-rgb) / <alpha-value>)',
        'ivory-elevated': 'rgb(var(--eh-ivory-elevated-rgb) / <alpha-value>)',
        'gold-brand': 'rgb(var(--eh-gold-rgb) / <alpha-value>)',
        'gold-ink': 'rgb(var(--eh-gold-ink-rgb) / <alpha-value>)',
        'sage-brand': 'rgb(var(--eh-sage-rgb) / <alpha-value>)',
        'clinical-white': 'rgb(var(--eh-white-rgb) / <alpha-value>)',
        'emergency-red': 'rgb(var(--eh-emergency-rgb) / <alpha-value>)',
        'emergency-soft': 'rgb(var(--eh-emergency-soft-rgb) / <alpha-value>)',
        'ink-primary': 'rgb(var(--eh-ink-primary-rgb) / <alpha-value>)',
        'ink-secondary': 'rgb(var(--eh-ink-secondary-rgb) / <alpha-value>)',
        'ink-muted': 'rgb(var(--eh-ink-muted-rgb) / <alpha-value>)',
        'border-hairline': 'rgb(var(--eh-border-rgb) / <alpha-value>)',
      },
      fontFamily: {
        sans: [
          'var(--font-dm-sans)',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          'sans-serif',
        ],
        heading: [
          'var(--font-manrope)',
          'var(--font-dm-sans)',
          'system-ui',
          'sans-serif',
        ],
        editorial: [
          'var(--font-playfair)',
          'Georgia',
          '"Times New Roman"',
          'serif',
        ],
        telugu: [
          'var(--font-telugu)',
          'var(--font-dm-sans)',
          '"Noto Sans Telugu"',
          'Gautami',
          'sans-serif',
        ],
      },
      fontSize: {
        display: ['clamp(2rem, 1.55rem + 2vw, 3.25rem)', { lineHeight: '1.16', letterSpacing: '-0.025em' }],
        'inner-display': ['clamp(1.75rem, 1.4rem + 1.45vw, 2.6875rem)', { lineHeight: '1.2', letterSpacing: '-0.02em' }],
        'title-lg': ['clamp(1.5rem, 1.32rem + 0.75vw, 2.125rem)', { lineHeight: '1.22', letterSpacing: '-0.02em' }],
        'title-md': ['clamp(1.25rem, 1.18rem + 0.25vw, 1.4375rem)', { lineHeight: '1.25', letterSpacing: '-0.015em' }],
        'title-sm': ['clamp(1rem, 0.96rem + 0.2vw, 1.1875rem)', { lineHeight: '1.32', letterSpacing: '-0.01em' }],
        'body-lg': ['clamp(1rem, 0.98rem + 0.12vw, 1.0625rem)', { lineHeight: '1.68' }],
        body: ['clamp(0.9375rem, 0.92rem + 0.1vw, 1rem)', { lineHeight: '1.65' }],
        'body-sm': ['0.9375rem', { lineHeight: '1.55' }],
        caption: ['clamp(0.75rem, 0.73rem + 0.08vw, 0.8125rem)', { lineHeight: '1.45', letterSpacing: '0.02em' }],
      },
      borderRadius: {
        editorial: '0.375rem',
        panel: '0.75rem',
        pill: '9999px',
      },
      boxShadow: {
        editorial: '0 1px 2px rgb(16 42 50 / 0.05), 0 8px 24px -8px rgb(16 42 50 / 0.08)',
        elevated: '0 4px 12px rgb(16 42 50 / 0.06), 0 20px 44px -12px rgb(16 42 50 / 0.12)',
      },
      maxWidth: {
        editorial: '82rem',
        content: '82rem',
        reading: '42rem',
      },
      spacing: {
        section: 'clamp(2.5rem, 4.5vw, 4.75rem)',
      },
    },
  },
  plugins: [],
};

export default config;
