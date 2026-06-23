/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  safelist: [
    { pattern: /^(bg|text|border)-(blue|purple|green|amber|cyan|rose|red|gray)-(50|100|200|300|400|500|600|700|800)$/ },
  ],
  theme: { extend: {} },
  plugins: [],
};
