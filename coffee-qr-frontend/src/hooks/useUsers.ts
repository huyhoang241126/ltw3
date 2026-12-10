import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createUser, getUsers } from '../api/userApi';
import { queryKeys } from '../api/queryKeys';
import type { CreateUserInput } from '../types/user';

export function useUsers() {
  return useQuery({ queryKey: queryKeys.users, queryFn: getUsers });
}

export function useCreateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateUserInput) => createUser(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.users }),
  });
}
