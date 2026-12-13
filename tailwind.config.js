/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    // BUG FIX: components/ was missing, so classes used only in
    // Sidebar/AppShell (e.g. `hidden lg:flex`) were never generated -
    // that's what made the desktop sidebar and mobile header overlap.
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
      },
      colors: {
        // Accent theme: every `rose` utility resolves through CSS vars
        // (--rose-NNN, set in globals.css) so Personal Settings can swap
        // the whole site accent (amber/sky/emerald/violet) per browser.
        rose: {
          50: 'rgb(var(--rose-50) / <alpha-value>)',
          100: 'rgb(var(--rose-100) / <alpha-value>)',
          200: 'rgb(var(--rose-200) / <alpha-value>)',
          300: 'rgb(var(--rose-300) / <alpha-value>)',
          400: 'rgb(var(--rose-400) / <alpha-value>)',
          500: 'rgb(var(--rose-500) / <alpha-value>)',
          600: 'rgb(var(--rose-600) / <alpha-value>)',
          700: 'rgb(var(--rose-700) / <alpha-value>)',
          800: 'rgb(var(--rose-800) / <alpha-value>)',
          900: 'rgb(var(--rose-900) / <alpha-value>)',
          950: 'rgb(var(--rose-950) / <alpha-value>)',
        },
        discord: {
          dark: '#111214',
          sidebar: '#1e1f22',
          primary: '#5865F2',
        }
      }
    },
  },
  plugins: [],
}