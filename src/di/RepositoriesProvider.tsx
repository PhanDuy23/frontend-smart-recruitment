import { type ReactNode, createContext, useContext, useMemo } from 'react'
import { AuthRepositoryImpl } from '@/infrastructure/repositories/AuthRepositoryImpl'
import { UsersRepositoryImpl } from '@/infrastructure/repositories/UsersRepositoryImpl'
import { CVRepositoryImpl } from '@/infrastructure/repositories/CVRepositoryImpl'
import { RecruitmentSessionRepositoryImpl } from '@/infrastructure/repositories/RecruitmentSessionRepositoryImpl'
import { EmailCvRepositoryImpl } from '@/infrastructure/repositories/EmailCvRepositoryImpl'
import { CandidateEmailRepositoryImpl } from '@/infrastructure/repositories/CandidateEmailRepositoryImpl'
import { AvailabilityRepositoryImpl } from '@/infrastructure/repositories/AvailabilityRepositoryImpl'
import { EmailTemplateRepositoryImpl } from '@/infrastructure/repositories/EmailTemplateRepositoryImpl'
import { InterviewInvitationRepositoryImpl } from '@/infrastructure/repositories/InterviewInvitationRepositoryImpl'
import { OfferRepositoryImpl } from '@/infrastructure/repositories/OfferRepositoryImpl'
import { NotificationRepositoryImpl } from '@/infrastructure/repositories/NotificationRepositoryImpl'

// 1. Define interface for repositories
export interface RepositoryContainer {
  authRepository: ReturnType<typeof AuthRepositoryImpl>
  usersRepository: ReturnType<typeof UsersRepositoryImpl>
  cvRepository: ReturnType<typeof CVRepositoryImpl>
  recruitmentSessionRepository: ReturnType<typeof RecruitmentSessionRepositoryImpl>
  emailCvRepository: ReturnType<typeof EmailCvRepositoryImpl>
  candidateEmailRepository: ReturnType<typeof CandidateEmailRepositoryImpl>
  availabilityRepository: ReturnType<typeof AvailabilityRepositoryImpl>
  emailTemplateRepository: ReturnType<typeof EmailTemplateRepositoryImpl>
  interviewInvitationRepository: ReturnType<typeof InterviewInvitationRepositoryImpl>
  offerRepository: ReturnType<typeof OfferRepositoryImpl>
  notificationRepository: ReturnType<typeof NotificationRepositoryImpl>
}

// 2. Create context with explicit type
const RepositoryContext = createContext<RepositoryContainer | undefined>(
  undefined,
)

// 3. Define props for Provider
interface RepositoryProviderProps {
  children: ReactNode
}

// 4. Implement Provider
export const RepositoryProvider = ({ children }: RepositoryProviderProps) => {
  const repositories = useMemo<RepositoryContainer>(
    () => ({
      authRepository: AuthRepositoryImpl(),
      usersRepository: UsersRepositoryImpl(),
      cvRepository: CVRepositoryImpl(),
      recruitmentSessionRepository: RecruitmentSessionRepositoryImpl(),
      emailCvRepository: EmailCvRepositoryImpl(),
      candidateEmailRepository: CandidateEmailRepositoryImpl(),
      availabilityRepository: AvailabilityRepositoryImpl(),
      emailTemplateRepository: EmailTemplateRepositoryImpl(),
      interviewInvitationRepository: InterviewInvitationRepositoryImpl(),
      offerRepository: OfferRepositoryImpl(),
      notificationRepository: NotificationRepositoryImpl(),
    }),
    [],
  )

  return (
    <RepositoryContext.Provider value={repositories}>
      {children}
    </RepositoryContext.Provider>
  )
}

// 5. Create custom hook
export const useRepository = (): RepositoryContainer => {
  const context = useContext(RepositoryContext)
  if (!context) {
    throw new Error('useRepository must be used within a RepositoryProvider')
  }
  return context
}
