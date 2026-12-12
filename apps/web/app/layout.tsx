import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Escrow B2B — Milestones, Split & Compliance',
  description:
    'B2B Escrow Platform for Milestone-Based Contracts, Fee Splitting, Disputes, and Auditing.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
