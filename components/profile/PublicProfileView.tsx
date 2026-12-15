import React from 'react'
import { IconLinkRow, toInstagramUrl } from '@/components/ui/LinkIcon'
import ShareLink from './ShareLink'
import FollowButton from './FollowButton'
import Button from '@/components/ui/Button'
import Badge from '@/components/ui/Badge'
import ProfileWork, { type ProfileWorkData } from './ProfileWork'
import type { ProfileView, Profile } from '@/lib/types'

interface PublicProfileViewProps {
  profile: Partial<ProfileView> & Profile
  isOwner?: boolean
  viewerId?: string | null
  initialFollowing?: boolean
  // Task 25. All optional so the preview fixtures keep working.
  work?: ProfileWorkData
  availability?: string | null
  disciplineLabels?: string[]
  currentCityName?: string | null
}

function formatDateShort(dateStr?: string | null): string {
  if (!dateStr) return ''
  try {
    const d = new Date(dateStr)
    return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(d)
  } catch {
    return dateStr
  }
}

function formatDateFull(dateStr?: string | null): string {
  if (!dateStr) return ''
  try {
    const d = new Date(dateStr)
    return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(d)
  } catch {
    return dateStr
  }
}

function getInitials(name?: string): string {
  if (!name) return ''
  const parts = name.trim().split(/\s+/)
  if (parts.length === 0) return ''
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export default function PublicProfileView({
  profile,
  isOwner = false,
  viewerId = null,
  initialFollowing = false,
  work,
  availability = null,
  disciplineLabels,
  currentCityName,
}: PublicProfileViewProps) {
  const initials = getInitials(profile.full_name)
  const locationsText =
    profile.locations && profile.locations.length > 0 ? profile.locations.join(' · ') : ''

  // Parse showreel embed URL if present. The dev-only preview fixture uses the
  // sentinel "placeholder" to render a blank black player instead of real content.
  const showreelPlaceholder = profile.showreel_url === 'placeholder'
  let embedUrl = ''
  if (profile.showreel_url && !showreelPlaceholder) {
    try {
      const url = new URL(profile.showreel_url)
      if (url.hostname.includes('youtube.com') || url.hostname.includes('youtu.be')) {
        const v = url.searchParams.get('v') || url.pathname.slice(1)
        embedUrl = `https://www.youtube-nocookie.com/embed/${v}`
      } else if (url.hostname.includes('vimeo.com')) {
        const id = url.pathname.split('/')[1]
        embedUrl = `https://player.vimeo.com/video/${id}`
      }
    } catch {
      embedUrl = ''
    }
  }

  const disciplines = disciplineLabels ?? profile.disciplines ?? []
  // Contact links the owner switched off are not shown. Missing means shown.
  const shown = (key: string) => profile.field_visibility?.[key] !== false
  const social = profile.social_links ?? {}
  const bioParagraphs = profile.bio ? profile.bio.split('\n\n') : []
  const galleryImages = profile.gallery && profile.gallery.length > 0 ? profile.gallery : []

  // Facts rows calculation
  const factsRows: { label: string; value: string }[] = []
  if (locationsText) factsRows.push({ label: 'Location', value: locationsText })
  if (profile.active_since) factsRows.push({ label: 'Active since', value: String(profile.active_since) })
  if (profile.languages && profile.languages.length > 0) {
    factsRows.push({ label: 'Languages', value: profile.languages.join(', ') })
  }
  if (profile.available_from) {
    factsRows.push({ label: 'Available from', value: formatDateFull(profile.available_from) })
  }

  return (
    <div className="container-reading py-8 md:py-10 flex flex-col gap-10">
      {/* 1. Header */}
      <div className="flex flex-col md:flex-row md:items-center gap-6">
        {profile.avatar_url ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={profile.avatar_url}
            alt={profile.full_name || 'Profile avatar'}
            className="w-[112px] h-[112px] md:w-[128px] md:h-[128px] rounded-[var(--radius)] object-cover bg-surface flex-shrink-0"
          />
        ) : (
          <div className="w-[112px] h-[112px] md:w-[128px] md:h-[128px] rounded-[var(--radius)] bg-surface border border-line flex items-center justify-center flex-shrink-0">
            {initials ? (
              <span className="t-title text-fg select-none">{initials}</span>
            ) : null}
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          {profile.full_name && (
            <h1 className="t-display text-[40px] md:text-[64px] text-fg leading-none">
              {profile.full_name}
            </h1>
          )}
          {profile.role_label && (
            <div className="t-meta text-fg">{profile.role_label}</div>
          )}
          {disciplines.length > 0 && <div className="t-meta">{disciplines.join(' · ')}</div>}
          {profile.base_city && <div className="t-meta">Based in {profile.base_city}</div>}
          {availability && (
            <div>
              <Badge tone="positive">{availability}</Badge>
            </div>
          )}
        </div>
      </div>

      {/* 2. Status */}
      <div className="flex flex-col gap-1.5 t-body text-fg">
        {profile.current_city && (
          <p>
            Currently in {currentCityName ?? profile.current_city}
            {profile.current_city_until ? ` until ${formatDateShort(profile.current_city_until)}` : ''}
          </p>
        )}
        {profile.open_for_collab && <p>Open for collaboration</p>}
        {profile.available_from && (
          <p>Available from {formatDateFull(profile.available_from)}</p>
        )}
      </div>

      {/* 3. Actions */}
      <div className="flex items-center gap-3">
        <ShareLink />
        {!isOwner && viewerId && (
          <FollowButton
            viewerId={viewerId}
            profileId={profile.id}
            fullName={profile.full_name}
            initialFollowing={initialFollowing}
          />
        )}
        {isOwner && (
          <Button variant="secondary" href="/me">
            Edit profile
          </Button>
        )}
      </div>

      {/* 4. Bio */}
      {bioParagraphs.length > 0 && (
        <div className="max-w-[60ch] flex flex-col gap-4 t-body text-fg">
          {bioParagraphs.map((para, idx) => (
            <p key={idx}>{para}</p>
          ))}
        </div>
      )}

      {/* 5. Facts */}
      {factsRows.length > 0 && (
        <div className="py-4 border-y border-line grid grid-cols-[140px_1fr] gap-y-3">
          {factsRows.map((row) => (
            <React.Fragment key={row.label}>
              <div className="t-meta text-muted flex items-center">{row.label}</div>
              <div className="t-body text-fg">{row.value}</div>
            </React.Fragment>
          ))}
        </div>
      )}

      {work && <ProfileWork {...work} />}

      {/* 6. Selected works */}
      {profile.works && profile.works.length > 0 && (
        <div className="flex flex-col gap-3">
          <div className="t-meta text-muted">SELECTED WORKS</div>
          <div className="border-t border-line">
            {profile.works.map((work, idx) => (
              <div key={idx} className="py-3 border-b border-line flex flex-col gap-1">
                <div className="flex items-center justify-between gap-4">
                  <span className="t-row text-fg">{work.title}</span>
                  <span className="t-num t-body text-muted">{work.year}</span>
                </div>
                <div className="t-meta text-muted">{work.kind}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 7. Showreel */}
      {showreelPlaceholder && (
        <div className="w-full aspect-video bg-bg rounded-[var(--radius)] border border-line flex items-end p-3">
          <span className="t-meta text-muted">SHOWREEL</span>
        </div>
      )}
      {embedUrl && (
        <div className="w-full aspect-video bg-surface rounded-[var(--radius)] overflow-hidden border border-line">
          <iframe
            src={embedUrl}
            className="w-full h-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            title="Showreel"
          />
        </div>
      )}

      {/* 8. Gallery */}
      {galleryImages.length > 0 && (
        <div className="flex flex-col gap-3">
          <div className="t-meta text-muted">MEDIA</div>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {galleryImages.map((src, idx) =>
              src ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  key={src + idx}
                  src={src}
                  alt={`${profile.full_name || 'Artist'} — gallery image ${idx + 1}`}
                  loading="lazy"
                  className="aspect-square w-full object-cover border border-line rounded-[var(--radius)]"
                />
              ) : (
                <div
                  key={`empty-${idx}`}
                  aria-hidden
                  className="aspect-square w-full bg-bg border border-line rounded-[var(--radius)]"
                />
              )
            )}
          </div>
        </div>
      )}

      {/* 9. Links: one logo per link (Task 23) */}
      {[
        'instagram',
        'website',
        'spotify',
        'soundcloud',
        'bandcamp',
        'youtube',
        'vimeo',
      ].some((key) => shown(key) && social[key as keyof typeof social]) && (
        <section className="flex flex-col gap-3">
          <h2 className="t-label">Contact</h2>
          <IconLinkRow
            links={[
              { href: shown('instagram') ? toInstagramUrl(social.instagram) : null, kind: 'instagram' },
              { href: shown('website') ? social.website : null, kind: 'website' },
              { href: shown('spotify') ? social.spotify : null },
              { href: shown('soundcloud') ? social.soundcloud : null },
              { href: shown('bandcamp') ? social.bandcamp : null },
              { href: shown('youtube') ? social.youtube : null },
              { href: shown('vimeo') ? social.vimeo : null },
            ]}
          />
        </section>
      )}
    </div>
  )
}
