'use client'

// Catches failures in the root layout itself, which app/error.tsx cannot.
import './globals.css'

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-bg text-fg font-body antialiased">
        <div className="container-reading py-16 flex flex-col items-start gap-4" role="alert">
          <h1 className="t-title text-fg">The site couldn&apos;t load</h1>
          <p className="t-body text-muted">Something failed while reading our data.</p>
          {error.digest && <p className="t-meta text-muted">Error reference: {error.digest}</p>}
          <button type="button" onClick={reset} className="t-body underline">
            Try again
          </button>
        </div>
      </body>
    </html>
  )
}
