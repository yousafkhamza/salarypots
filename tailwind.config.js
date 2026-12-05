/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      colors: {
        brand: {
          50: '#effaf8',
          100: '#d6f2ee',
          200: '#ade4dc',
          500: '#14968a',
          600: '#0f7f75',
          700: '#0f766e',
          800: '#115e59',
          900: '#134e4a',
        },
        ink: {
          DEFAULT: '#14211f',
          soft: '#4a5856',
          muted: '#5f6d6b',
        },
        surface: '#f6f8f8',
        line: '#e3e8e7',
      },
      borderRadius: {
        card: '16px',
      },
      boxShadow: {
        card: '0 1px 2px rgba(16, 40, 38, 0.04), 0 4px 16px rgba(16, 40, 38, 0.06)',
        lift: '0 8px 24px rgba(15, 118, 110, 0.28)',
      },
    },
  },
  plugins: [],
};
