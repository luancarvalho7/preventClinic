/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        'funnel': ['Funnel Display', 'sans-serif'],
        'inter': ['Inter', 'sans-serif'],
        'sans': ['Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        accent: '#272A75',
        primary: '#272A75',
        blue: {
          50: '#eeeef8',
          100: '#d5d6f0',
          200: '#abade1',
          300: '#8184d2',
          400: '#575bc3',
          500: '#3538a0',
          600: '#272A75',
          700: '#1f225d',
          800: '#171946',
          900: '#10112f',
          950: '#080918',
        },
        cyan: {
          50: '#eff0f9',
          100: '#d8d9f1',
          200: '#b1b4e3',
          300: '#8a8ed5',
          400: '#6367c7',
          500: '#4245a8',
          600: '#333690',
          700: '#272A75',
          800: '#1c1e5c',
          900: '#111343',
          950: '#090a24',
        },
      },
      accentColor: {
        DEFAULT: '#272A75',
      },
    },
  },
  plugins: [],
};
