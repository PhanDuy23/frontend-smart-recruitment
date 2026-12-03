import { createFileRoute } from '@tanstack/react-router'
import OfferManagementPage from '@/presentation/features/offers/OfferManagementPage'

export const Route = createFileRoute('/_app/offers')({
  component: OffersRoute,
})

function OffersRoute() {
  return <OfferManagementPage />
}
