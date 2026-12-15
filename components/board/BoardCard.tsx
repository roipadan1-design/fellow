import Link from 'next/link'
import Avatar from '@/components/ui/Avatar'
import Badge from '@/components/ui/Badge'
import ImInButton from '@/components/board/ImInButton'
import { formatRange } from '@/lib/week'
import type { CreditPerson, VocabEntry, WeekBoardRow } from '@/lib/types'

interface BoardCardProps {
  row: WeekBoardRow
  people: CreditPerson[]
  disciplineLabels: string[]
  roles: VocabEntry[]
  userId: string | null
  userDisciplines: string[]
  alreadyIn: boolean
}

export default function BoardCard({
  row,
  people,
  disciplineLabels,
  roles,
  userId,
  userDisciplines,
  alreadyIn,
}: BoardCardProps) {
  const link = row.evidence_url || row.ticket_url

  return (
    <article className="card p-4 flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <p className="t-meta">
          {formatRange(row.date, row.end_date)}
          {row.time ? ` · ${row.time.slice(0, 5)}` : ''}
        </p>
        <h2 className="t-row text-fg">
          {row.production_id ? (
            <Link href={`/p/${row.production_id}`} className="hover:underline underline-offset-4">
              {row.title}
            </Link>
          ) : (
            row.title
          )}
        </h2>
        <p className="t-meta">
          {row.venue_source_id ? (
            <Link href={`/sources/${row.venue_source_id}`} className="underline underline-offset-4">
              {row.venue_name}
            </Link>
          ) : (
            row.venue_name
          )}
          {` · ${row.market_name}`}
          {link && (
            <>
              {' · '}
              <a href={link} target="_blank" rel="noreferrer" className="underline underline-offset-4">
                Source
              </a>
            </>
          )}
        </p>
      </div>

      {(disciplineLabels.length > 0 || row.is_demo) && (
        <div className="flex flex-wrap gap-1.5">
          {row.is_demo && <Badge tone="accent">Demo</Badge>}
          {disciplineLabels.map((label) => (
            <Badge key={label} tone="outline">
              {label}
            </Badge>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          {people.slice(0, 5).map((p) => (
            <Link key={p.handle} href={`/a/${p.handle}`} aria-label={p.full_name}>
              <Avatar src={p.avatar_url} name={p.full_name} size={32} />
            </Link>
          ))}
          {row.credit_count > 5 && <span className="t-meta">+{row.credit_count - 5}</span>}
        </div>
        <ImInButton
          productionId={row.production_id}
          eventId={row.event_id}
          roles={roles}
          userId={userId}
          userDisciplines={userDisciplines}
          alreadyIn={alreadyIn}
          returnTo="/"
        />
      </div>
    </article>
  )
}
