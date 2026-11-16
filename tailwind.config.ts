import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{js,ts,jsx,tsx,mdx}', './components/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        /**
         * Bộ màu Landify Nest (public/assets/README.txt):
         * teal #0F766E · teal đậm #115E59 · vàng #F59E0B / #FBBF24 · xám #64748B · mint #CCFBF1
         * (trùng thang Tailwind: teal-700 · teal-800 · amber-500/400 · slate-500 · teal-100)
         */
        nest: {
          teal: '#0F766E',
          'teal-dark': '#115E59',
          amber: '#F59E0B',
          yellow: '#FBBF24',
          slate: '#64748B',
          mint: '#CCFBF1',
          'mint-soft': '#F0FDFA',
        },
        brand: {
          50: '#F0FDFA',
          100: '#CCFBF1',
          500: '#0F766E',
          600: '#0F766E',
          700: '#115E59',
        },
        landifi: {
          /** giữ tên cũ cho tương thích — nay là teal thương hiệu */
          blue: '#0F766E',
          yellow: '#F59E0B',
          ink: '#0a0c10',
          card: '#0e121c',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        display: ['var(--font-display)', 'var(--font-sans)', 'system-ui', 'sans-serif'],
      },
      keyframes: {
        'app-progress': {
          '0%': { transform: 'translateX(-100%) scaleX(0.35)' },
          '50%': { transform: 'translateX(-20%) scaleX(0.55)' },
          '100%': { transform: 'translateX(120%) scaleX(0.35)' },
        },
      },
      animation: {
        'app-progress': 'app-progress 1.1s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};

export default config;
