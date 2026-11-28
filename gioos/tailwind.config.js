/** @type {import('tailwindcss').Config} */
const token = (nome) => `rgb(var(--${nome}) / <alpha-value>)`;

module.exports = {
  content: ['./app/**/*.{ts,tsx}', './src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        sfondo: token('sfondo'),
        superficie: token('superficie'),
        rialzo: token('rialzo'),
        bordo: token('bordo'),
        testo: token('testo'),
        tenue: token('tenue'),
        primario: token('primario'),
        'su-primario': token('su-primario'),
        pericolo: token('pericolo'),
        avviso: token('avviso'),
        successo: token('successo'),
        folletto: '#F59E0B',
        hirewave: '#0EA5E9',
        studio: '#8B5CF6',
        salute: '#10B981',
        personale: '#EC4899',
      },
      minHeight: { tocco: '48px' },
      minWidth: { tocco: '48px' },
    },
  },
  plugins: [],
};
