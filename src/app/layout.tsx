import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'PPC Hourly Production Management (Enterprise)',
  description: 'Live hourly garment line production tracking with Supabase & Vercel security'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
