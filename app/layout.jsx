import './globals.css';

export const metadata = {
  title: 'WebDND — Modern Tabletop VTT',
  description: 'Modern D&D 5e and BG3-inspired Tabletop RPG & Virtual Map Platform',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="icon" href="/favicon.ico" sizes="any" />
      </head>
      <body className="bg-[#0D1017] text-[#E6E9F0] font-sans antialiased min-h-screen selection:bg-[#D4A853]/25 selection:text-[#E6C278]">
        {children}
      </body>
    </html>
  );
}
