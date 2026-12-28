/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: '#D65D8B',
          soft: '#F5B8CC',
          blush: '#FFF5F8',
          light: '#FCE7EF',
          dusty: '#E88EAF',
          deep: '#A83F70',
          plum: '#49243B',
          text: '#30232B',
          muted: '#887783',
          border: '#F1DDE5',
          success: '#20A486',
          warning: '#E9A23B',
          error: '#E56B79',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 2px 10px -2px rgba(73, 36, 59, 0.05), 0 1px 3px -1px rgba(73, 36, 59, 0.04)',
        card: '0 4px 20px -4px rgba(73, 36, 59, 0.06), 0 1px 4px -1px rgba(214, 93, 139, 0.04)',
        elevated: '0 12px 32px -8px rgba(73, 36, 59, 0.12), 0 4px 12px -4px rgba(214, 93, 139, 0.08)',
        pink: '0 8px 24px -6px rgba(214, 93, 139, 0.35)',
      },
      borderRadius: {
        card: '16px',
        btn: '11px',
      },
      backgroundImage: {
        'pink-gradient': 'linear-gradient(135deg, #D65D8B 0%, #A83F70 100%)',
        'pink-soft-gradient': 'linear-gradient(135deg, #FFF5F8 0%, #FCE7EF 100%)',
        'hero-glow': 'radial-gradient(circle at 20% 20%, rgba(245, 184, 204, 0.42), transparent 55%), radial-gradient(circle at 80% 15%, rgba(214, 93, 139, 0.18), transparent 50%)',
      },
    },
  },
  plugins: [],
};
