import { JetBrains_Mono, Inter } from 'next/font/google';
import Link from 'next/link';
import './globals.css';

const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono', weight: ['400', '500', '700'] });
const sans = Inter({ subsets: ['latin'], variable: '--font-sans', weight: ['400', '500', '600'] });

export const metadata = {
  title: 'depgraph — npm supply-chain explorer',
  description: 'Explore npm package dependencies and maintainer risk using a graph database.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className={`${mono.variable} ${sans.variable}`}>
        <div className="min-h-screen bg-paper text-ink font-sans">
          <header className="border-b border-wire/30">
            <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
              <Link href="/" className="font-mono text-sm font-medium tracking-tight">
                depgraph<span className="text-signal">.</span>
              </Link>
              <nav className="flex gap-6 text-sm">
                <Link href="/" className="hover:text-signal transition-colors">
                  search
                </Link>
                <Link href="/dashboard" className="hover:text-signal transition-colors">
                  risk dashboard
                </Link>
              </nav>
            </div>
          </header>
          <main className="max-w-4xl mx-auto px-6 py-10">{children}</main>
        </div>
      </body>
    </html>
  );
}
