/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ivory: '#f5ecdc', // 양피지
        cream: '#ecdfc6',
        beige: '#dccaa6',
        sand: '#c1a67e',
        ink: '#2b1a0f', // 짙은 월넛
        mocha: '#6e4e34',
        accent: '#96621f', // 황동
        wood: '#5b3a22',
        woodDark: '#3b2415',
        brass: '#c49a45',
      },
      fontFamily: {
        serif: ['"Gowun Batang"', '"Noto Serif KR"', 'serif'],
        sans: ['"Noto Sans KR"', 'system-ui', 'sans-serif'],
        mono: ['"DM Mono"', 'ui-monospace', 'monospace'],
      },
      keyframes: {
        pop: {
          '0%': { transform: 'scale(.6)', opacity: '0' },
          '30%': { opacity: '1' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        flash: { '0%': { opacity: '.95' }, '100%': { opacity: '0' } },
        dot: {
          '0%, 80%, 100%': { opacity: '.2', transform: 'scale(.8)' },
          '40%': { opacity: '1', transform: 'scale(1)' },
        },
        rise: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        pop: 'pop .8s ease-out both',
        flash: 'flash .45s ease-out forwards',
        dot: 'dot 1.4s infinite ease-in-out both',
        rise: 'rise .6s ease-out both',
      },
    },
  },
  plugins: [],
};
