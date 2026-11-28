import localFont from 'next/font/local';

export const manrope = localFont({
  src: [
    {
      path: '../assets/fonts/manrope-latin-wght-normal.woff2',
      weight: '200 800',
      style: 'normal',
    },
  ],
  variable: '--font-manrope',
  display: 'swap',
  fallback: ['system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
});

export const dmSans = localFont({
  src: [
    {
      path: '../assets/fonts/dm-sans-latin-wght-normal.woff2',
      weight: '100 1000',
      style: 'normal',
    },
    {
      path: '../assets/fonts/dm-sans-latin-wght-italic.woff2',
      weight: '100 1000',
      style: 'italic',
    },
  ],
  variable: '--font-dm-sans',
  display: 'swap',
  fallback: ['system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
});

export const playfairDisplay = localFont({
  src: [
    {
      path: '../assets/fonts/playfair-display-latin-wght-normal.woff2',
      weight: '400 900',
      style: 'normal',
    },
    {
      path: '../assets/fonts/playfair-display-latin-wght-italic.woff2',
      weight: '400 900',
      style: 'italic',
    },
  ],
  variable: '--font-playfair',
  display: 'swap',
  fallback: ['Georgia', 'Times New Roman', 'serif'],
});

export const notoSansTelugu = localFont({
  src: [
    {
      path: '../assets/fonts/noto-sans-telugu-telugu-wght-normal.woff2',
      weight: '100 900',
      style: 'normal',
    },
  ],
  variable: '--font-telugu',
  display: 'swap',
  adjustFontFallback: false,
  fallback: ['Gautami', 'Noto Sans Telugu', 'sans-serif'],
});

export const fontVariableClasses = `${manrope.variable} ${dmSans.variable} ${playfairDisplay.variable} ${notoSansTelugu.variable}`;
