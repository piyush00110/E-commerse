'use client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { wishlistAPI } from '@/services/api';
import { useAuth } from './useAuthQuery';

export function useWishlist() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data: wishlist, isLoading, refetch } = useQuery({
    queryKey: ['wishlist'],
    queryFn: () => wishlistAPI.get(),
    select: (data) => data.data,
    enabled: !!user,
    staleTime: 30 * 1000,
  });

  const addToWishlist = useMutation({
    mutationFn: (productId: string) => wishlistAPI.add(productId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['wishlist'] });
    },
  });

  const removeFromWishlist = useMutation({
    mutationFn: (productId: string) => wishlistAPI.remove(productId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['wishlist'] });
    },
  });

  const toggleWishlist = useMutation({
    mutationFn: async (productId: string) => {
      const isInWishlist = wishlist?.products?.some((p: any) => p._id === productId || p.id === productId) || false;
      if (isInWishlist) {
        await wishlistAPI.remove(productId);
      } else {
        await wishlistAPI.add(productId);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['wishlist'] });
    },
  });

  const isInWishlist = (productId: string) => {
    return wishlist?.products?.some((p: any) => p._id === productId || p.id === productId) || false;
  };

  return {
    items: wishlist?.products || [],
    isLoading,
    refetch,
    addToWishlist: addToWishlist.mutateAsync,
    removeFromWishlist: removeFromWishlist.mutateAsync,
    toggleWishlist: toggleWishlist.mutateAsync,
    isInWishlist,
    isAdding: addToWishlist.isPending,
    isRemoving: removeFromWishlist.isPending,
    isToggling: toggleWishlist.isPending,
  };
}