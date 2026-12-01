import { type CVDetail } from '@/domain/models/CV'
import {
  type OfferDetails,
  type SetOfferPayload,
} from '@/domain/models/Offer'

export interface OfferRepository {
  /**
   * Fetch all candidates for a specific recruitment session who are in the Offer stage.
   */
  getOfferCandidatesBySession: (
    sessionId: string,
    signal?: AbortSignal,
  ) => Promise<CVDetail[]>

  /**
   * Save offer details to candidate CV note and update expected salary / available from if provided.
   */
  saveOfferDetails: (
    cvId: string,
    payload: SetOfferPayload,
    currentNote?: string | null,
  ) => Promise<string>

  /**
   * Update the offer status within the candidate's CV note.
   */
  updateOfferStatus: (
    cvId: string,
    status: OfferDetails['status'],
    currentNote?: string | null,
  ) => Promise<string>
}
