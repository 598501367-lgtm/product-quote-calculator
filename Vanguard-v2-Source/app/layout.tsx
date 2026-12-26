import type { Metadata } from 'next'
import '../src/style.css'
export const metadata: Metadata = {
  title: 'Vanguard Perimeter | Quote configurator',
  description: 'Configure an illustrative modular perimeter quotation.',
  robots: 'noindex,nofollow',
}
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
