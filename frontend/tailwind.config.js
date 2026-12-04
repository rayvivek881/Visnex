function token(variable) {
  return `rgb(var(${variable}) / <alpha-value>)`
}

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        app: token('--bg-app'),
        sidebar: token('--bg-sidebar'),
        surface: token('--bg-surface'),
        raised: token('--bg-raised'),
        hover: token('--bg-hover'),

        primary: token('--text-primary'),
        secondary: token('--text-secondary'),
        tertiary: token('--text-tertiary'),

        line: token('--border-default'),
        hairline: token('--border-subtle'),
        strong: token('--border-strong'),

        accent: token('--accent'),
        accentHover: token('--accent-hover'),
        accentSoft: token('--accent-soft'),
        accentText: token('--accent-text'),
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        panel: '0 1px 2px rgb(var(--shadow-rgb) / 0.05), 0 4px 14px rgb(var(--shadow-rgb) / 0.06)',
        raised: '0 2px 6px rgb(var(--shadow-rgb) / 0.07), 0 12px 28px rgb(var(--shadow-rgb) / 0.09)',
        composer: '0 1px 3px rgb(var(--shadow-rgb) / 0.06), 0 8px 24px rgb(var(--shadow-rgb) / 0.08)',
      },
      keyframes: {
        dot: {
          '0%, 70%, 100%': { opacity: '0.3', transform: 'translateY(0)' },
          '35%': { opacity: '1', transform: 'translateY(-3px)' },
        },
        rise: {
          '0%': { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        pulseRing: {
          '0%': { transform: 'scale(1)', opacity: '0.5' },
          '100%': { transform: 'scale(1.7)', opacity: '0' },
        },
      },
      animation: {
        dot: 'dot 1.1s ease-in-out infinite',
        rise: 'rise 0.26s cubic-bezier(0.2, 0.7, 0.3, 1)',
        pulseRing: 'pulseRing 1.4s ease-out infinite',
      },
    },
  },
  plugins: [],
}
