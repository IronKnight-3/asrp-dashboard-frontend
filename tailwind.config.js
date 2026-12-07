/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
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