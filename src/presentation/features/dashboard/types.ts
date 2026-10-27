import type { ReactNode } from 'react'
import type { UserRole } from '@/domain/models/Users'

export interface DashboardMetric {
  id: string
  label: string
  value: string | number
  subtext?: string
  trend?: {
    value: string
    isPositive: boolean
  }
  theme?: 'default' | 'amber' | 'emerald' | 'sky' | 'purple' | 'rose'
}

export interface DashboardActionItem {
  id: string
  title: string
  description: string
  priority: 'high' | 'medium' | 'low'
  badgeText: string
  actionLabel: string
  actionUrl?: string
  onClick?: () => void
}

export interface RoleDashboardConfig {
  role: UserRole
  roleTitle: string
  roleSubtitle: string
  badgeLabel: string
  badgeTheme: 'rose' | 'purple' | 'sky' | 'amber' | 'emerald'
  primaryAction: {
    label: string
    icon?: ReactNode
    actionType: 'create_jd' | 'create_user' | 'upload_cv' | 'view_scorecards'
  }
  defaultMetrics: DashboardMetric[]
  actionItems: DashboardActionItem[]
}
