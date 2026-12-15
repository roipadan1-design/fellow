export default function ErrorText({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p className="t-meta text-urgent" role="alert">
      {message}
    </p>
  )
}
