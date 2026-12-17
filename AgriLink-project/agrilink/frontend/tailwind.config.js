/** @type {import('tailwindcss').Config} */
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // brand
        field: { DEFAULT: v('field'), 900: v('brand-900'), 800: v('brand-800'), 700: v('field-700'), 600: v('brand-600'), 500: v('brand-500') },
        haldi: { DEFAULT: v('accent'), 600: v('accent-600'), 100: v('haldi-100'), ink: v('haldi-ink') },
        wheat: '#E9DFC4',
        // supporting accents
        sky: { DEFAULT: v('sky'), soft: v('sky-soft') },
        clay: { DEFAULT: v('clay'), soft: v('clay-soft') },
        leaf: { DEFAULT: v('leaf'), soft: v('leaf-soft') },
        // surfaces & text (flip in dark mode)
        paper: v('paper'),
        surface: v('surface'),
        ink: { DEFAULT: v('ink'), 2: v('ink-2'), 3: v('ink-3') },
        line: v('line'),
        up: v('up'),
        down: v('down'),
        sidebar: v('sidebar'),
      },
      fontFamily: {
        sans: ['"Geist Variable"', '"Noto Sans Devanagari Variable"', 'system-ui', 'sans-serif'],
        mono: ['"Geist Mono Variable"', 'ui-monospace', 'monospace'],
        hi: ['"Noto Sans Devanagari Variable"', '"Geist Variable"', 'sans-serif'],
      },
      maxWidth: { page: '1240px' },
      letterSpacing: { tightest: '-0.045em' },
      boxShadow: {
        card: '0 1px 0 rgb(var(--shadow) / .04), 0 1px 2px rgb(var(--shadow) / .06)',
        pop: '0 24px 60px -20px rgb(var(--shadow) / .35)',
        lift: '0 18px 40px -18px rgb(var(--shadow) / .28)',
      },
    },
  },
  plugins: [],
}
