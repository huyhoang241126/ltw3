import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createUser, getUser } from '../api/userApi';
import { queryKeys } from '../api/queryKeys';
import { storageKeys } from '../utils/storage';
import { errorStatus } from '../utils/problemDetail';
import { setLocalValue, useLocalValue } from './createLocalStore';

const isUserId = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v > 0;

/** Sinh email khách vì user-service bắt buộc email NOT NULL + UNIQUE */
function guestEmail(): string {
  const random = Math.random().toString(36).slice(2, 8);
  return `guest-${Date.now()}-${random}@guest.coffeeqr.vn`;
}

/**
 * Nhận diện khách: kiểm tra userId đã lưu bằng GET /users/{id};
 * 404 thì xóa để hỏi lại tên.
 */
export function useCustomer() {
  const [userId, , clearUserId] = useLocalValue<number | null>(storageKeys.userId, isUserId, null);
  const query = useQuery({
    queryKey: queryKeys.user(userId ?? 0),
    queryFn: () => getUser(userId ?? 0),
    enabled: userId !== null,
    staleTime: 5 * 60 * 1000,
    retry: (count, error) => errorStatus(error) !== 404 && count < 2,
  });

  const notFound = query.isError && errorStatus(query.error) === 404;
  useEffect(() => {
    if (notFound) clearUserId();
  }, [notFound, clearUserId]);

  return {
    userId,
    user: query.data ?? null,
    isChecking: userId !== null && query.isPending,
    error: notFound ? null : query.error,
    refetch: query.refetch,
    needsIdentity: userId === null || notFound,
  };
}

export function useRegisterCustomer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ fullName, phone }: { fullName: string; phone?: string }) =>
      createUser({ fullName, phone, email: guestEmail() }),
    onSuccess: (user) => {
      qc.setQueryData(queryKeys.user(user.id), user);
      setLocalValue(storageKeys.userId, user.id);
    },
  });
}
