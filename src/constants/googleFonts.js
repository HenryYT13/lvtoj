// Comprehensive Google Fonts list (coding/monospace first, followed by popular Google Fonts)
export const GOOGLE_FONTS = [
  'JetBrains Mono',
  'Fira Code',
  'Source Code Pro',
  'Roboto Mono',
  'IBM Plex Mono',
  'Space Mono',
  'Inconsolata',
  'Ubuntu Mono',
  'Courier Prime',
  'Anonymous Pro',
  'PT Mono',
  'Overpass Mono',
  'Share Tech Mono',
  'Cousine',
  'Nanum Gothic Coding',
  'Oxygen Mono',
  'Nova Mono',
  'Syne Mono',
  'Major Mono Display',
  'VT323',
  'Press Start 2P',
  'Silkscreen',
  'Pixelify Sans',
  'B612 Mono',
  'Red Hat Mono',
  'Martian Mono',
  'Spline Sans Mono',
  'Azeret Mono',
  'Chivo Mono',
  'Fragment Mono',
  'Sono',
  'Xanh Mono',
  'DM Mono',
  'Cutive Mono',
  'Sometype Mono',
  'Victor Mono',
  'Geist Mono',
  'Inter',
  'Roboto',
  'Open Sans',
  'Lato',
  'Montserrat',
  'Poppins',
  'Noto Sans',
  'Nunito',
  'Raleway',
  'Ubuntu',
  'Merriweather',
  'Playfair Display',
  'Work Sans',
  'Rubik',
  'Quicksand',
  'Karla',
  'Manrope',
  'Plus Jakarta Sans',
  'Be Vietnam Pro',
  'Lexend',
];

const loadedFonts = new Set();

export function loadGoogleFont(fontName) {
  if (!fontName || typeof document === 'undefined') return;
  const clean = fontName.trim();
  if (!clean || loadedFonts.has(clean)) return;
  loadedFonts.add(clean);
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(clean)}:wght@400;600;700&display=swap`;
  document.head.appendChild(link);
}
