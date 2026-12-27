/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        bg: '#09090B',
        surface: '#111114',
        card: '#16161A',
        elevated: '#131317',
        inset: '#1B1B21',
        canvas: '#0C0C0F',
        border: '#24242A',
        stroke: '#26262E',
        primary: '#F4F4F5',
        muted: '#A1A1AA',
        subtle: '#71717A',
        accent: '#DC2626',
        'accent-bright': '#EF4444',
        'accent-dark': '#991B1B',
        'accent-deep': '#7F1D1D',
        amber: '#F59E0B',
      },
      fontFamily: {
        sans: [
          'Inter',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
      },
    },
  },
  plugins: [],
};
