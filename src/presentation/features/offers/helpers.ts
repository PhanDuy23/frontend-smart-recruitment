// Re-export nhãn, cấu hình và helper dùng cho module quản lý offer.
export {
  type OfferStatus,
  type OfferRecordStatus,
  type OfferRecord,
  type OfferCandidateRow,
  type OfferDetails,
  type SetOfferPayload,
  type CreateOfferPayload,
  type UpdateOfferPayload,
  type UpdateOfferStatusPayload,
  type OfferMetricsData,
  isOfferTerminal,
  extractSalaryNumeric,
  parseOfferDetails,
  serializeOfferDetails,
  isCandidateInOfferPipeline,
} from '@/domain/models/Offer'
