import { useRepository } from '@/di/RepositoriesProvider'
import { type UserListQuery } from '@/domain/models/Users'

export const useGetAllUsers = (
  params?: UserListQuery,
  enabled?: boolean,
) => {
  const { usersRepository } = useRepository()
  const query = usersRepository.getAll(params, { enabled })

  return {
    result: query.data,
    ...query,
  }
}
