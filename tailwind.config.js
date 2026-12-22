/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#18211F',
        sub: '#4F5C59',
        line: '#DCE2E0',
        edge: '#80908B',
        wash: '#F3F6F5',
        accent: { DEFAULT: '#12604F', dark: '#0D4A3D' },
        warn: '#A33B12',
      },
      fontFamily: {
        jp: ['"Hiragino Kaku Gothic ProN"', '"Hiragino Sans"', '"Noto Sans JP"', '"Yu Gothic UI"', 'Meiryo', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
