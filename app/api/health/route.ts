import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

// Read-only. `last_sync` is null only when no sync has ever succeeded; a failed
// read is reported as an error, never as null (rule 2).
export async function GET() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseAnonKey) {
    return NextResponse.json(
      { supabase: 'missing_env', session: false },
      { status: 500 }
    )
  }

  try {
    const supabase = await createClient()
    const { data: { session } } = await supabase.auth.getSession()

    // Test a lightweight query to verify db connectivity
    const { error } = await supabase.from('markets').select('slug').limit(1)

    if (error) {
      return NextResponse.json(
        { supabase: 'unreachable', session: Boolean(session), error: error.message },
        { status: 500 }
      )
    }

    const { data: lastRun, error: syncError } = await supabase
      .from('sync_runs')
      .select('finished_at')
      .order('finished_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (syncError) {
      return NextResponse.json(
        {
          supabase: 'ok',
          session: Boolean(session),
          error: `Could not read the last sync time: ${syncError.message}`,
        },
        { status: 500 }
      )
    }

    return NextResponse.json(
      { supabase: 'ok', session: Boolean(session), last_sync: lastRun?.finished_at ?? null },
      { status: 200 }
    )
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    return NextResponse.json(
      { supabase: 'unreachable', session: false, error: message },
      { status: 500 }
    )
  }
}
