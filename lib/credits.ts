import type { CreditStatus, VocabEntry } from '@/lib/types'
import type { BadgeTone } from '@/components/ui/Badge'

/** Statuses anyone may see. Pending and declined stay between the two people involved. */
export const PUBLIC_CREDIT_STATUSES: CreditStatus[] = [
  'self_declared',
  'confirmed_colleague',
  'confirmed_org',
]

export function creditBadge(
  status: CreditStatus,
  sourceUrl?: string | null,
): { label: string; tone: BadgeTone } {
  if (sourceUrl) return { label: 'Sourced', tone: 'accent' }
  switch (status) {
    case 'confirmed_colleague':
    case 'confirmed_org':
      return { label: 'Confirmed', tone: 'positive' }
    case 'pending':
      return { label: 'Waiting for an answer', tone: 'outline' }
    case 'declined':
      return { label: 'Declined', tone: 'outline' }
    default:
      return { label: 'Self-declared', tone: 'neutral' }
  }
}

export function creditRoles(vocab: VocabEntry[]): VocabEntry[] {
  return vocab.filter((v) => v.category === 'credit_role' && !v.deprecated)
}
