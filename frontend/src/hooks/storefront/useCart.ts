'use client';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { cartAPI } from '@/services/api';
import { useToast } from '@/context/ToastContext';

interface CartItem {
  id: string;
  productId: string;
  name: string;
  image: string;
  price: number;
  quantity: number;
}

interface Cart {
  id: string;
  userId: string;
  items: CartItem[];
  totalItems: number;
  totalPrice: number;
}

interface CartState {
  cart: Cart | null;
  cartCount: number;
  isOpen: boolean;
  loading: boolean;
  fetchCart: () => Promise<void>;
  addToCart: (productId: string, quantity?: number) => Promise<void>;
  updateQuantity: (itemId: string, quantity: number) => Promise<void>;
  removeItem: (itemId: string) => Promise<void>;
  clearCart: () => Promise<void>;
  toggleCart: () => void;
  openCart: () => void;
  closeCart: () => void;
  refreshCart: () => Promise<void>;
}

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      cart: null,
      cartCount: 0,
      isOpen: false,
      loading: false,

      fetchCart: async () => {
        set({ loading: true });
        try {
          const response = await cartAPI.get();
          const data = response.data.data;
          set({ 
            cart: data, 
            cartCount: data.totalItems || 0,
            loading: false 
          });
        } catch (error) {
          console.error('Failed to fetch cart:', error);
          set({ loading: false });
        }
      },

      addToCart: async (productId: string, quantity = 1) => {
        set({ loading: true });
        try {
          const response = await cartAPI.add(productId, quantity);
          const data = response.data.data;
          set({ 
            cart: data, 
            cartCount: data.totalItems || 0,
            loading: false,
            isOpen: true,
          });
          // Trigger custom event for other components
          window.dispatchEvent(new CustomEvent('cart-updated'));
        } catch (error: any) {
          set({ loading: false });
          const message = error?.response?.data?.message || 'Failed to add to cart';
          throw new Error(message);
        }
      },

      updateQuantity: async (itemId: string, quantity: number) => {
        if (quantity < 1) return;
        set({ loading: true });
        try {
          const response = await cartAPI.update(itemId, quantity);
          const data = response.data.data;
          set({ 
            cart: data, 
            cartCount: data.totalItems || 0,
            loading: false 
          });
          window.dispatchEvent(new CustomEvent('cart-updated'));
        } catch (error) {
          console.error('Failed to update quantity:', error);
          set({ loading: false });
        }
      },

      removeItem: async (itemId: string) => {
        set({ loading: true });
        try {
          const response = await cartAPI.remove(itemId);
          const data = response.data.data;
          set({ 
            cart: data, 
            cartCount: data.totalItems || 0,
            loading: false 
          });
          window.dispatchEvent(new CustomEvent('cart-updated'));
        } catch (error) {
          console.error('Failed to remove item:', error);
          set({ loading: false });
        }
      },

      clearCart: async () => {
        set({ loading: true });
        try {
          await cartAPI.clear();
          set({ 
            cart: { id: '', userId: '', items: [], totalItems: 0, totalPrice: 0 },
            cartCount: 0,
            loading: false 
          });
          window.dispatchEvent(new CustomEvent('cart-updated'));
        } catch (error) {
          console.error('Failed to clear cart:', error);
          set({ loading: false });
        }
      },

      toggleCart: () => set((state) => ({ isOpen: !state.isOpen })),
      openCart: () => set({ isOpen: true }),
      closeCart: () => set({ isOpen: false }),
      refreshCart: () => get().fetchCart(),
    }),
    {
      name: 'cart-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ 
        cart: state.cart, 
        cartCount: state.cartCount 
      }),
    }
  )
);