import { useState } from 'react'
import { HmJdDialog } from './HmJdEditorModal'
import type { HmJd, HmJdInput } from '@/domain/models/HmJd'

export interface CreateJdModalProps {
  isOpen: boolean
  onClose: () => void
  onSubmit?: (input: HmJdInput) => void
  onSuccess?: (newJd: HmJd) => void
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

