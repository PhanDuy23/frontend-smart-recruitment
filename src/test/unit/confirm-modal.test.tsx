import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ConfirmModal } from '@/presentation/components/modal/ConfirmModal'
import { RejectJdModal } from '@/presentation/features/hr-manager/jd/RejectJdModal'

describe('ConfirmModal', () => {
  it('does not render when isOpen is false', () => {
    const { container } = render(
      <ConfirmModal
        isOpen={false}
        title="Xác nhận gửi"
        onConfirm={vi.fn()}
        onClose={vi.fn()}
      />,
    )
    expect(container.firstChild).toBeNull()
  })

  it('renders title, description and calls onConfirm when clicked', () => {
    const onConfirm = vi.fn()
    const onClose = vi.fn()

    render(
      <ConfirmModal
        isOpen={true}
        title="Xác nhận gửi JD"
        description="Nội dung chuyên môn sẽ không thể sửa."
        confirmText="Xác nhận gửi"
        onConfirm={onConfirm}
        onClose={onClose}
      />,
    )

    expect(screen.getByText('Xác nhận gửi JD')).toBeDefined()
    expect(
      screen.getByText('Nội dung chuyên môn sẽ không thể sửa.'),
    ).toBeDefined()

    const confirmBtn = screen.getByRole('button', { name: /Xác nhận gửi/i })
    fireEvent.click(confirmBtn)
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it('calls onClose when cancel button is clicked', () => {
    const onClose = vi.fn()

    render(
      <ConfirmModal
        isOpen={true}
        title="Xóa bản nháp"
        cancelText="Hủy bỏ"
        onConfirm={vi.fn()}
        onClose={onClose}
      />,
    )

    const cancelBtn = screen.getByRole('button', { name: /Hủy bỏ/i })
    fireEvent.click(cancelBtn)
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})

describe('RejectJdModal', () => {
  it('renders textarea and allows typing reason', () => {
    const onChangeReason = vi.fn()
    const onConfirm = vi.fn()
    const onClose = vi.fn()

    render(
      <RejectJdModal
        isOpen={true}
        isPending={false}
        reason=""
        onChangeReason={onChangeReason}
        onConfirm={onConfirm}
        onClose={onClose}
      />,
    )

    expect(screen.getByText('Từ chối yêu cầu JD')).toBeDefined()
    const textarea = screen.getByRole('textbox')
    fireEvent.change(textarea, { target: { value: 'Thiếu mô tả chi tiết' } })
    expect(onChangeReason).toHaveBeenCalledWith('Thiếu mô tả chi tiết')
  })

  it('calls onConfirm when confirm button clicked with reason', () => {
    const onConfirm = vi.fn()

    render(
      <RejectJdModal
        isOpen={true}
        isPending={false}
        reason="Yêu cầu sửa lại kỹ năng"
        onChangeReason={vi.fn()}
        onConfirm={onConfirm}
        onClose={vi.fn()}
      />,
    )

    const confirmBtn = screen.getByRole('button', {
      name: /✕ Xác nhận từ chối/i,
    })
    expect(confirmBtn).toBeDefined()
    fireEvent.click(confirmBtn)
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })
})

