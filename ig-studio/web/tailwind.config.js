export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Cairo', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        ink: '#08040f',
        ink2: '#0d0718',
        plum: {
          400: '#c084fc',
          500: '#a855f7',
          600: '#9333ea',
        },
      },
      boxShadow: {
        glow: '0 0 60px -20px rgba(168,85,247,.75)',
        card: '0 18px 60px -30px rgba(0,0,0,.9)',
      },
    },
  },
  plugins: [],
};
