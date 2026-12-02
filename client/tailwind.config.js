/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,jsx}',
    './src/components/**/*.{js,jsx}',
    './src/app/**/*.{js,jsx}',
  ],
  theme: {
    extend: {
      colors: {
        background: 'var(--background)',
        foreground: 'var(--text-primary)',
        surface: {
          DEFAULT: 'var(--surface)',
          secondary: 'var(--surface-secondary)',
          muted: 'var(--surface-muted)',
        },
        card: {
          DEFAULT: 'var(--surface)',
          foreground: 'var(--text-primary)',
        },
        popover: {
          DEFAULT: 'var(--surface)',
          foreground: 'var(--text-primary)',
        },
        primary: {
          DEFAULT: 'var(--primary)',
          hover: 'var(--primary-hover)',
          light: 'var(--primary-light)',
          soft: 'var(--primary-soft)',
          foreground: '#FFFFFF',
          50: '#FFF0EA',
          100: '#FFE0D4',
          200: '#FFC1A8',
          400: '#FF764D',
          500: '#FF3C00',
          600: '#E63500',
          700: '#CC2F00',
        },
        'text-primary': 'var(--text-primary)',
        'text-secondary': 'var(--text-secondary)',
        'text-muted': 'var(--text-muted)',
        muted: {
          DEFAULT: 'var(--surface-muted)',
          foreground: 'var(--text-secondary)',
        },
        accent: {
          DEFAULT: 'var(--primary-soft)',
          foreground: 'var(--primary)',
        },
        border: {
          DEFAULT: 'var(--border)',
          light: 'var(--border-light)',
        },
        input: 'var(--border)',
        ring: 'var(--primary)',
        sidebar: {
          background: 'var(--sidebar-background)',
          text: 'var(--sidebar-text)',
          active: 'var(--sidebar-active)',
          'active-text': 'var(--sidebar-active-text)',
        },
      },
      borderRadius: {
        'apple': '0.75rem',
        'apple-lg': '1rem',
        'apple-xl': '1.25rem',
      },
      boxShadow: {
        'subtle': '0 1px 2px 0 rgba(24, 24, 24, 0.03), 0 1px 4px -1px rgba(24, 24, 24, 0.03)',
        'apple': '0 4px 16px -2px rgba(24, 24, 24, 0.06), 0 2px 6px -1px rgba(24, 24, 24, 0.03)',
        'apple-dark': '0 4px 20px -2px rgba(0, 0, 0, 0.35), 0 2px 6px -1px rgba(0, 0, 0, 0.25)',
      },
      fontFamily: {
        sans: [
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          'Helvetica',
          'Arial',
          'sans-serif',
        ],
      },
    },
  },
  plugins: [],
};
