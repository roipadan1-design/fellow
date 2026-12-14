'use client'

import Button from '@/components/ui/Button'

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="container-reading py-16 flex flex-col items-start gap-4" role="alert">
      <h1 className="t-title text-fg">This page couldn&apos;t load</h1>
      <p className="t-body text-muted">
        Something failed while reading our data, so we are not showing a partial or empty list.
      </p>
      {error.digest && <p className="t-meta text-muted">Error reference: {error.digest}</p>}
      <Button type="button" onClick={reset}>
        Try again
      </Button>
    </div>
  )
}
