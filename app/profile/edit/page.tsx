import { redirect } from 'next/navigation'

interface PageProps {
  searchParams: Promise<{ welcome?: string }>
}

/** The profile editor lives on /me since Task 25; old links still work. */
export default async function ProfileEditPage({ searchParams }: PageProps) {
  const { welcome } = await searchParams
  redirect(welcome === '1' ? '/me?welcome=1' : '/me')
}
