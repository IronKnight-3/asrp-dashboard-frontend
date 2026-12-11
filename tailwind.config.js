/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    // BUG FIX: components/ was missing, so classes used only in
    // Sidebar/AppShell (e.g. `hidden lg:flex`) were never generated —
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