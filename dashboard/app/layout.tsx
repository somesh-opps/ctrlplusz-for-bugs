import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Inter, JetBrains_Mono } from 'next/font/google'
import { TooltipProvider } from '@/components/ui/tooltip'
import { CreditProvider } from '@/components/credit-context'
import './globals.css'

const _inter = Inter({ subsets: ['latin'], variable: '--font-sans' })
const _jetbrainsMono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono' })

export const metadata: Metadata = {
  title: 'Bug Replay — Developer Intelligence',
  description:
    'AI-powered failure-intelligence platform for software developers. Detect, understand, replay, fix, and verify bugs.',
  icons: {
    icon: [
      {
        url: '/icon-light-32x32.png',
        media: '(prefers-color-scheme: light)',
      },
      {
        url: '/icon-dark-32x32.png',
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: '/icon.svg',
        type: 'image/svg+xml',
      },
    ],
    apple: '/apple-icon.png',
  },
}

export const viewport: Viewport = {
  colorScheme: 'dark',
  themeColor: '#0a0a0b',
  userScalable: true,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" suppressHydrationWarning className={`dark bg-background ${_inter.variable} ${_jetbrainsMono.variable}`}>
      <body className="antialiased font-sans">
        <CreditProvider>
          <TooltipProvider delay={200}>{children}</TooltipProvider>
        </CreditProvider>
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
