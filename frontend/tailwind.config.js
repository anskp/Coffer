/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        coffer: {
          dark: '#0B0F17',
          surface: '#121824',
          card: '#182133',
          border: '#222F47',
          accent: '#3B82F6',
          success: '#10B981',
          warning: '#F59E0B',
          danger: '#EF4444',
          gold: '#EAB308',
        },
      },
    },
  },
  plugins: [],
};

