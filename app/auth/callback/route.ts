import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { must } from '@/lib/supabase/must'
import { safeNext } from '@/lib/safe-next'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const next = safeNext(searchParams.get('next'))

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) {
      const { data: { user } } = await supabase.auth.getUser()
      let targetNext = next

      if (user) {
        const { data: profile } = must(
          await supabase.from('profiles').select('role_label, disciplines').eq('id', user.id).maybeSingle(),
          'profiles',
        )

        const incomplete = !profile || !profile.role_label || !profile.disciplines || profile.disciplines.length === 0
        if (incomplete && next === '/') {
          targetNext = '/me?welcome=1'
        }
      }

      const forwardedHost = request.headers.get('x-forwarded-host')
      const isLocalEnv = process.env.NODE_ENV === 'development'
      if (isLocalEnv) {
        return NextResponse.redirect(`${origin}${targetNext}`)
      } else if (forwardedHost) {
        return NextResponse.redirect(`https://${forwardedHost}${targetNext}`)
      } else {
        return NextResponse.redirect(`${origin}${targetNext}`)
      }
    }
  }

  return NextResponse.redirect(`${origin}/signin?error=auth_callback_failed`)
}
