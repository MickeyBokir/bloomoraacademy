import './globals.css';
export const metadata = { title: 'Bloomora Academy', description: 'Administrasi les Bloomora Academy', icons: { icon: '/icon-192.png', apple: '/icon-192.png' }, robots: { index: false, follow: false } };
export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#1b2d47' };
export default function Layout({ children }) {
  return <html lang="id"><head><link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" /><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700&family=Marcellus&display=swap" /></head><body>{children}</body></html>;
}
