import { Suspense } from 'react'
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { Route as SessionDetailRoute } from '@/routes/_app/recruitment-sessions/$sessionId'

const auth = vi.hoisted(() => ({ role: 'hr_manager' }))
const selection = vi.hoisted(() => ({
  sessionId: '00000000-0000-0000-0000-000000000001',
  new_for_hr: '00000000-0000-0000-0000-000000000002',
}))

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-router')>()),
  createFileRoute: () => (options: object) => ({
    options,
    useSearch: () => ({ new_for_hr: selection.new_for_hr }),
    useParams: () => ({ sessionId: selection.sessionId }),
  }),
}))

vi.mock('@/presentation/provider/auth/auth-provider', () => ({
  useAuth: () => ({ user: { role: { name: auth.role } } }),
}))

vi.mock(
  '@/presentation/features/recruitment-sessions/RecruitmentSessionsPage',
  () => ({
    default: (props: { initialSessionId?: string; initialHrId?: string }) => (
      <output>{JSON.stringify(props)}</output>
    ),
  }),
)

afterEach(cleanup)

it.each([
  'hr_manager',
  'hiring_manager',
  'hr',
  'admin',
  'technical_interviewer',
])('opens session detail from path param and prefills HR only for HR Manager (%s)', async (role) => {
  auth.role = role
  const Component = SessionDetailRoute.options.component!
  await act(async () => {
    render(
      <Suspense>
        <Component />
      </Suspense>,
    )
  })
  expect(JSON.parse((await screen.findByRole('status')).textContent!)).toEqual(
    role === 'hr_manager'
      ? {
          initialSessionId: selection.sessionId,
          initialHrId: selection.new_for_hr,
        }
      : { initialSessionId: selection.sessionId },
  )
})