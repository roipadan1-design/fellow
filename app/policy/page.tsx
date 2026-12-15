import Link from 'next/link'

export const metadata = { title: 'Your content' }

export default function PolicyPage() {
  const email = process.env.NEXT_PUBLIC_FEEDBACK_EMAIL
  if (!email) {
    throw new Error('NEXT_PUBLIC_FEEDBACK_EMAIL environment variable is missing')
  }

  return (
    <div className="container-reading py-8 md:py-12 flex flex-col gap-5 t-body text-fg">
      <h1 className="t-title">Your content</h1>
      <p>Fellow does not train AI on your content.</p>
      <p>You can export and delete everything you put here.</p>
      <ul className="list-disc pl-5 flex flex-col gap-2">
        <li>
          Deleting: you can remove your credits, repertoire, availability windows and photos from your profile
          yourself. To delete your account, write to{' '}
          <a href={`mailto:${email}`} className="underline underline-offset-4">
            {email}
          </a>
          .
        </li>
        <li>
          Exporting: a download button is not built yet. It comes in the next phase. Until then, ask at the same
          address.
        </li>
      </ul>
      <p className="t-meta">
        See also the{' '}
        <Link href="/privacy" className="underline underline-offset-4">
          privacy page
        </Link>
        .
      </p>
    </div>
  )
}
