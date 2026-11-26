/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        fh: {
          navy: '#0B3B70',
          navyDark: '#072950',
          navyLight: '#E8F0FA',
          crimson: '#D9232E',
          crimsonDark: '#B31923',
          crimsonLight: '#FDECEE',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
