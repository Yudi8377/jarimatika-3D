/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Montserrat', 'Inter', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['Montserrat', 'Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        onetel: {
          bg: '#101010',
          card: '#191919',
          footer: '#1c1c1c',
          nav: '#202020',
          border: '#303030',
          magenta: '#d54ab6',
          terra: '#c14000',
          teal: '#009988',
          amber: '#ffa500',
        },
        brand: {
          50: '#eef6ff',
          100: '#d9eaff',
          200: '#b6d4ff',
          300: '#84b6ff',
          400: '#4d8dff',
          500: '#2563eb',
          600: '#1d4ed8',
          700: '#1e40af',
          800: '#1e3a8a',
          900: '#1e3a6e',
        },
        ink: '#0f172a',
      },
      boxShadow: {
        soft: '0 10px 40px -12px rgba(30, 58, 138, 0.35)',
        onetel: '0 18px 45px -16px rgba(0, 0, 0, 0.75)',
      },
    },
  },
  plugins: [],
};
