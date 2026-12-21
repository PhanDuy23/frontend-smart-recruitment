// Hàm tiện ích xử lý và kiểm tra dữ liệu nhóm kỹ năng thay thế (OR groups).
import type { SkillOrGroupDTO } from '@/domain/models/JD'

export function formatOrBranchSkills(branch: string[]): string {
  return branch.filter(Boolean).join(' + ')
}

export function formatSkillOrGroupSummary(group: SkillOrGroupDTO): string {
  const branches = group.options.map(formatOrBranchSkills).filter(Boolean)
  if (!branches.length) return group.group_name
  return branches.join(' HOẶC ')
}