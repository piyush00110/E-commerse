'use client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { orderAPI } from '@/services/api';
import { useAuth } from './useAuthQuery';

export function useOrders() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data: orders, isLoading, refetch } = useQuery({
    queryKey: ['orders'],
    queryFn: () => orderAPI.getMine(),
    select: (data) => data.data,
    enabled: !!user,
    staleTime: 30 * 1000,
  });

  const getOrder = (id: string) => {
    return useQuery({
      queryKey: ['order', id],
      queryFn: () => orderAPI.getById(id),
      select: (data) => data.data,
      enabled: !!id,
      staleTime: 30 * 1000,
    });
  };

  const createOrder = useMutation({
    mutationFn: (data: { shippingAddress: any; paymentMethod: string }) => orderAPI.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['cart'] });
    },
  });

  return {
    orders: orders || [],
    isLoading,
    refetch,
    createOrder: createOrder.mutateAsync,
    isCreating: createOrder.isPending,
    getOrder,
  };
}