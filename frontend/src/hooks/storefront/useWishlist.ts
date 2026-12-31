'use client';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { wishlistAPI } from '@/services/api';

interface WishlistItem {
  productId: string;
  addedAt: string;
}

interface WishlistState {
  items: WishlistItem[];
  loading: boolean;
  fetchWishlist: () => Promise<void>;
  addToWishlist: (productId: string) => Promise<void>;
  removeFromWishlist: (productId: string) => Promise<void>;
  toggleWishlist: (productId: string) => Promise<void>;
  isInWishlist: (productId: string) => boolean;
  clearWishlist: () => void;
}

export const useWishlist = create<WishlistState>()(
  persist(
    (set, get) => ({
      items: [],
      loading: false,

      fetchWishlist: async () => {
        set({ loading: true });
        try {
          const response = await wishlistAPI.get();
          const data = response.data.data;
          const items = (data.products || []).map((p: any) => ({
            productId: p._id || p.id,
            addedAt: new Date().toISOString(),
          }));
          set({ items, loading: false });
        } catch (error) {
          console.error('Failed to fetch wishlist:', error);
          set({ loading: false });
        }
      },

      addToWishlist: async (productId: string) => {
        if (get().isInWishlist(productId)) return;
        set({ loading: true });
        try {
          await wishlistAPI.add(productId);
          set((state) => ({
            items: [...state.items, { productId, addedAt: new Date().toISOString() }],
            loading: false,
          }));
        } catch (error) {
          console.error('Failed to add to wishlist:', error);
          set({ loading: false });
        }
      },

      removeFromWishlist: async (productId: string) => {
        set({ loading: true });
        try {
          await wishlistAPI.remove(productId);
          set((state) => ({
            items: state.items.filter((item) => item.productId !== productId),
            loading: false,
          }));
        } catch (error) {
          console.error('Failed to remove from wishlist:', error);
          set({ loading: false });
        }
      },

      toggleWishlist: async (productId: string) => {
        if (get().isInWishlist(productId)) {
          await get().removeFromWishlist(productId);
        } else {
          await get().addToWishlist(productId);
        }
      },

      isInWishlist: (productId: string) => {
        return get().items.some((item) => item.productId === productId);
      },

      clearWishlist: () => set({ items: [] }),
    }),
    {
      name: 'wishlist-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ items: state.items }),
    }
  )
);