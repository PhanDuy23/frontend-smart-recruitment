import { useState } from 'react'
import { HmJdDialog } from '../jd/HmJdPage'
import type { CreateJdInput } from '@/domain/models/JobDescription'
export interface CreateJdModalProps {
  isOpen: boolean
  onClose: () => void
  onSubmit?: (input: CreateJdInput) => void
  onSuccess?: (newJd: any) => void
}
export default function CreateJdModal(props: CreateJdModalProps) {
  return props.isOpen ? (
    <CreateSession onClose={props.onClose} onSuccess={props.onSuccess} />
  ) : null
}
function CreateSession({
  onClose,
  onSuccess,
}: Pick<CreateJdModalProps, 'onClose' | 'onSuccess'>) {
  const [id, setId] = useState<string>()
  return (
    <HmJdDialog
      id={id}
      onClose={onClose}
      onSaved={(jd) => {
        setId(jd.id)
        onSuccess?.(jd)
      }}
    />
  )
}
