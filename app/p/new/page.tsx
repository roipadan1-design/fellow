import { redirect } from 'next/navigation'
import NewProductionForm from '@/components/production/NewProductionForm'
import { createClient } from '@/lib/supabase/server'
import { must } from '@/lib/supabase/must'
import { creditRoles } from '@/lib/credits'
import type { VocabEntry } from '@/lib/types'

export const metadata = { title: 'Add a production' }

export default async function NewProductionPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/signin?next=/p/new')

  const { data: vocabData } = must(
    await supabase.from('vocab').select('*').order('sort_order', { ascending: true }),
    'vocab',
  )
  const vocab = (vocabData || []) as VocabEntry[]

  return (
    <div className="container-reading py-6 md:py-10 flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="t-title text-fg">Add a production</h1>
        <p className="t-body text-muted">Work that is not on the board, past or upcoming.</p>
      </div>
      <NewProductionForm
        userId={user.id}
        roles={creditRoles(vocab)}
        disciplines={vocab.filter((v) => v.category === 'discipline' && !v.deprecated)}
      />
    </div>
  )
}
