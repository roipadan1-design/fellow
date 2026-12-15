import { ImageResponse } from 'next/og'
import { createClient } from '@/lib/supabase/server'
import type { Profile, VocabEntry } from '@/lib/types'
import { vocabLabel } from '@/lib/labels'
import { must } from '@/lib/supabase/must'

export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

// Design tokens — DECISIONS.md §OG-Image-Hex-Exception
// Satori's ImageResponse canvas cannot read CSS variables, so these are the one
// place in the codebase where literal hex is allowed (rule 7's stated exception).
// That also means they do not update themselves: these drifted from
// app/globals.css and were re-synced by hand in Task 21. Mirror of the :root
// tokens as of that pass — re-check these whenever the palette moves.
const C = {
  bg: '#0A0A0A',
  fg: '#FAFAFA',
  muted: '#8B8B94',
  accent: '#AA80FF',
  line: '#242428',
} as const

async function loadFont(): Promise<ArrayBuffer> {
  const url = 'https://fonts.gstatic.com/s/archivo/v19/k3kPo8UDI-1M0wlSV9XQ.woff'
  const res = await fetch(url)
  // A 404 body is HTML, which crashes the image renderer if passed on as a font.
  if (!res.ok) throw new Error(`Font request failed: ${res.status}`)
  return res.arrayBuffer()
}

interface PageProps {
  params: Promise<{ handle: string }>
}

export default async function ProfileOGImage({ params }: PageProps) {
  const { handle } = await params

  const supabase = await createClient()
  const { data: profileData } = must(
    await supabase
      .from('profiles')
      .select('full_name, role_label, disciplines, base_city, is_public')
      .eq('handle', handle)
      .maybeSingle(),
    'profiles',
  )

  const profile = profileData as Pick<
    Profile,
    'full_name' | 'role_label' | 'disciplines' | 'base_city' | 'is_public'
  > | null

  // If profile not found or not public, still render a generic card
  const name = profile?.full_name ?? handle
  const roleLabel = profile?.role_label ?? ''
  const { data: vocabData } = must(
    await supabase.from('vocab').select('*').eq('category', 'discipline'),
    'vocab',
  )
  const vocab = (vocabData || []) as VocabEntry[]
  const disciplines = [
    (profile?.disciplines ?? []).map((d) => vocabLabel(vocab, 'discipline', d)).join(', '),
    profile?.base_city,
  ]
    .filter(Boolean)
    .join(' · ')
  const handleDisplay = `@${handle}`

  let fontData: ArrayBuffer | null = null
  try {
    fontData = await loadFont()
  } catch (error) {
    // The card still renders, in the default font.
    console.error('Open Graph font could not be loaded', error)
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: '1200px',
          height: '630px',
          background: C.bg,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px',
          fontFamily: 'Archivo, sans-serif',
          border: `1px solid ${C.line}`,
        }}
      >
        {/* Top bar: brand mark */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <rect x="3.5" y="3" width="7" height="18" fill={C.fg} />
              <rect x="13.5" y="12" width="7" height="9" fill={C.fg} />
            </svg>
            <span
              style={{
                fontSize: '13px',
                fontWeight: 500,
                letterSpacing: '0.12em',
                textTransform: 'uppercase' as const,
                color: C.muted,
              }}
            >
              FELLOW.
            </span>
          </div>
        </div>

        {/* Centre: name + role */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
            flex: 1,
            justifyContent: 'center',
          }}
        >
          <div
            style={{
              fontSize: '64px',
              fontWeight: 800,
              color: C.fg,
              lineHeight: 1.0,
              letterSpacing: '-0.03em',
              textTransform: 'uppercase' as const,
            }}
          >
            {name}
          </div>
          {roleLabel && (
            <div
              style={{
                fontSize: '18px',
                fontWeight: 400,
                color: C.muted,
                letterSpacing: '0.02em',
              }}
            >
              {roleLabel}
            </div>
          )}
          {disciplines && (
            <div
              style={{
                fontSize: '13px',
                fontWeight: 500,
                letterSpacing: '0.06em',
                textTransform: 'uppercase' as const,
                color: C.muted,
              }}
            >
              {disciplines}
            </div>
          )}
        </div>

        {/* Bottom: handle */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
          }}
        >
          <div
            style={{
              fontSize: '13px',
              fontWeight: 500,
              letterSpacing: '0.06em',
              textTransform: 'uppercase' as const,
              color: C.accent,
            }}
          >
            {handleDisplay}
          </div>
          <div
            style={{
              fontSize: '13px',
              fontWeight: 500,
              letterSpacing: '0.06em',
              textTransform: 'uppercase' as const,
              color: C.muted,
            }}
          >
            Artist Profile
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: fontData
        ? [{ name: 'Archivo', data: fontData, weight: 800, style: 'normal' as const }]
        : undefined, // an empty list would remove the default font too
    },
  )
}
