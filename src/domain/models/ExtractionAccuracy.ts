export interface AggregatedScalarFieldPerCv {
  cv_id: string
  predicted: unknown
  reference: unknown
  match: boolean
  exact_match?: boolean
  tolerance_match?: boolean
  absolute_error?: number
}

export interface AggregatedScalarField {
  field_id: string
  label: string
  metric_type: 'exact' | 'date' | 'int_tolerance' | string
  compared: number
  matched: number
  accuracy: number | null
  exact_match_rate: number | null
  tolerance_match_rate?: number | null
  mean_absolute_error?: number | null
  per_cv: AggregatedScalarFieldPerCv[]
}

export interface AggregatedWorkField {
  field_id: string
  label: string
  pair_field_accuracy: number | null
  compared_pairs: number
  matched_pairs: number
  missed_entities?: string[]
  extra_entities?: string[]
}

export interface AggregatedListSectionPerCv {
  cv_id: string
  precision: number | null
  recall: number | null
  f1: number | null
  spurious_rate: number | null
  spurious_items: string[]
  missed_items: string[]
  ground_truth_count: number
  predicted_count: number
  matched_count: number
}

export interface AggregatedListSection {
  label: string
  cv_count: number
  mean_precision: number
  mean_recall: number
  mean_f1: number
  mean_spurious_rate: number
  per_cv: AggregatedListSectionPerCv[]
}

export type ExtractionListKey =
  | 'skills'
  | 'projects'
  | 'certificates'
  | 'educations'
  | 'languages'

export interface PerCvSummary {
  cv_id: string
  field_accuracy: number | null
  macro_entity_f1: number | null
  identity_contact_accuracy: number | null
  experience_time_accuracy: number | null
}

export interface ExtractionAccuracyDashboard {
  group_labels: Record<string, string>
  identity_contact: { fields: AggregatedScalarField[] }
  experience_time: {
    fields: AggregatedScalarField[]
    work_fields: AggregatedWorkField[]
    work_entity_f1: number | null
  }
  skills_education_cert_lang: {
    lists: Record<ExtractionListKey, AggregatedListSection>
  }
  per_cv_summary: PerCvSummary[]
  per_cv_detail: CvAccuracyReport[]
}

export interface SessionExtractionAccuracy {
  recruitment_session_id: string
  months_tolerance: number
  cv_count: number
  evaluated_count: number
  with_baseline: number
  overall: {
    mean_field_accuracy: number | null
    mean_macro_entity_f1: number | null
  } | null
  dashboard: ExtractionAccuracyDashboard | null
  per_cv: CvAccuracyReport[]
}

export interface ScalarFieldRow {
  field_id: string
  label: string
  metric_type: string
  predicted: unknown
  reference: unknown
  match: boolean
  exact_match?: boolean
  tolerance_match?: boolean
  absolute_error?: number
}

export interface ListSetMetrics {
  label: string
  precision: number | null
  recall: number | null
  f1: number | null
  spurious_rate: number | null
  spurious_items: string[]
  missed_items: string[]
  ground_truth_count: number
  predicted_count: number
  matched_count: number
}

export interface CvAccuracyReport {
  cv_id: string
  has_baseline: boolean
  message?: string
  months_tolerance?: number
  overall?: {
    field_accuracy: number | null
    macro_entity_f1: number | null
    fields_compared: number
    fields_matched: number
  }
  field_groups?: {
    identity_contact: { label: string; fields: ScalarFieldRow[] }
    experience_time: {
      label: string
      fields: ScalarFieldRow[]
      work_experiences: {
        entity: string
        field_stats: ScalarFieldRow[]
      }[]
    }
    skills_education_cert_lang: {
      label: string
      list_set_metrics: Record<string, ListSetMetrics>
    }
  }
  scalar_fields?: unknown[]
  sections?: unknown
}