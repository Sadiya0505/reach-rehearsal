/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        civic: {
          50: '#F2F7F5',
          100: '#E0EDE8',
          200: '#C0DBD1',
          300: '#93BFB1',
          400: '#5F9C8A',
          500: '#3D7E6C',
          600: '#2A6354',
          700: '#1B4D43',
          800: '#163D36',
          900: '#112E29',
        },
        warm: {
          50: '#FDF6F0',
          100: '#F9E7D6',
          200: '#F2CCAA',
          300: '#E8A874',
          400: '#D9823E',
          500: '#C26D2D',
          600: '#A4551E',
          700: '#844218',
          800: '#673314',
        },
        surface: {
          canvas: '#F6F7F4',
          card: '#FFFFFF',
          muted: '#EEF1EC',
          border: '#DCE2DA',
          ink: '#17211F',
          secondary: '#4B5955',
        },
      },
      fontFamily: {
        sans: [
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          '"Helvetica Neue"',
          'Arial',
          'sans-serif',
        ],
      },
      boxShadow: {
        card: '0 1px 2px rgba(23, 33, 31, 0.04), 0 4px 12px rgba(23, 33, 31, 0.04)',
        'card-hover': '0 2px 6px rgba(23, 33, 31, 0.06), 0 8px 20px rgba(23, 33, 31, 0.07)',
      },
      animation: {
        'pulse-soft': 'pulseSoft 2.4s ease-in-out infinite',
        'fade-up': 'fadeUp 0.35s ease-out both',
      },
      keyframes: {
        pulseSoft: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.6' },
        },
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [],
};
