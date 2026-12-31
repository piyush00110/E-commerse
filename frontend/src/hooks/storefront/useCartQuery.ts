'use client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { cartAPI } from '@/services/api';
import { useAuth } from './useAuthQuery';

export function useCart() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data: cart, isLoading, refetch } = useQuery({
    queryKey: ['cart'],
    queryFn: () => cartAPI.get(),
    select: (data) => data.data,
    enabled: !!user,
    staleTime: 30 * 1000,
  });

  const addToCart = useMutation({
    mutationFn: ({ productId, quantity }: { productId: string; quantity?: number }) => cartAPI.add(productId, quantity || 1),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cart'] });
    },
  });

  const updateQuantity = useMutation({
    mutationFn: ({ itemId, quantity }: { itemId: string; quantity: number }) => cartAPI.update(itemId, quantity),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cart'] });
    },
  });

  const removeItem = useMutation({
    mutationFn: (itemId: string) => cartAPI.remove(itemId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cart'] });
    },
  });

  const clearCart = useMutation({
    mutationFn: () => cartAPI.clear(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cart'] });
    },
  });

  return {
    cart,
    cartCount: cart?.totalItems || 0,
    isLoading,
    refetch,
    addToCart: addToCart.mutateAsync,
    updateQuantity: updateQuantity.mutateAsync,
    removeItem: removeItem.mutateAsync,
    clearCart: clearCart.mutateAsync,
    isAdding: addToCart.isPending,
    isUpdating: updateQuantity.isPending,
    isRemoving: removeItem.isPending,
  };
}