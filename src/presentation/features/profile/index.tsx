import { m } from '@/paraglide/messages'
import { useAuth } from '@/presentation/provider/auth/auth-provider'

export default function ProfilePage() {
  const { user } = useAuth()

  return (
    <main className="mx-auto max-w-4xl px-6 py-10">
      <section className="rounded-2xl border border-slate-800 bg-[#0b172a] p-8 shadow-xl">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-blue-400">
          {m.profile_eyebrow()}
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-white">
          {m.profile_title()}
        </h1>
        <p className="mt-2 text-sm text-slate-400 leading-relaxed">
          {m.profile_description()}
        </p>

        <div className="mt-8 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-800 bg-[#0f1d32] p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              {m.profile_full_name_label()}
            </p>
            <p className="mt-2 text-base font-semibold text-white">
              {[user?.firstName, user?.lastName].filter(Boolean).join(' ') ||
                m.profile_empty_value()}
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0f1d32] p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              {m.profile_email_label()}
            </p>
            <p className="mt-2 text-base font-semibold text-white">
              {user?.email || m.profile_empty_value()}
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0f1d32] p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              {m.profile_provider_label()}
            </p>
            <p className="mt-2 text-base font-semibold text-white">
              {user?.provider || m.profile_empty_value()}
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0f1d32] p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              {m.profile_role_label()}
            </p>
            <p className="mt-2 text-base font-semibold text-blue-400 uppercase tracking-wide">
              {(typeof user?.role === 'string'
                ? user.role
                : user?.role?.name) || m.profile_empty_value()}
            </p>
          </div>
        </div>
      </section>
    </main>
  )
}
