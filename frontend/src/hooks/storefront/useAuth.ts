'use client';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { authAPI } from '@/services/api';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/context/ToastContext';

interface User {
  _id: string;
  name: string;
  email: string;
  role: string;
  avatar?: string;
}

interface AuthState {
  user: User | null;
  loading: boolean;
  initialized: boolean;
  setUser: (user: User | null) => void;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (data: Partial<User>) => Promise<void>;
  initialize: () => Promise<void>;
}

export const useAuth = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      loading: false,
      initialized: false,

      setUser: (user) => set({ user }),

      initialize: async () => {
        if (get().initialized) return;
        
        try {
          // Check for existing session
          const { data: { session } } = await supabase.auth.getSession();
          
          if (session?.user) {
            // Fetch user profile
            const response = await authAPI.getProfile();
            const userData = response.data.data;
            if (userData) {
              set({ user: userData, initialized: true });
              return;
            }
          }
          
          // Check localStorage fallback
          const stored = localStorage.getItem('user');
          if (stored) {
            try {
              const userData = JSON.parse(stored);
              set({ user: userData, initialized: true });
              return;
            } catch {
              localStorage.removeItem('user');
            }
          }
        } catch (error) {
          console.error('Auth initialization failed:', error);
        } finally {
          set({ initialized: true });
        }
      },

      login: async (email: string, password: string) => {
        set({ loading: true });
        try {
          const response = await authAPI.login({ email, password });
          const userData = response.data.data;
          set({ user: userData, loading: false });
          localStorage.setItem('user', JSON.stringify(userData));
        } catch (error: any) {
          set({ loading: false });
          const message = error?.response?.data?.message || 'Login failed';
          throw new Error(message);
        }
      },

      register: async (name: string, email: string, password: string) => {
        set({ loading: true });
        try {
          const response = await authAPI.register({ name, email, password });
          const userData = response.data.data;
          set({ user: userData, loading: false });
          localStorage.setItem('user', JSON.stringify(userData));
        } catch (error: any) {
          set({ loading: false });
          const message = error?.response?.data?.message || 'Registration failed';
          throw new Error(message);
        }
      },

      logout: async () => {
        set({ loading: true });
        try {
          await supabase.auth.signOut();
        } catch (error) {
          console.error('Logout error:', error);
        } finally {
          set({ user: null, loading: false });
          localStorage.removeItem('user');
        }
      },

      updateProfile: async (data: Partial<User>) => {
        set({ loading: true });
        try {
          const response = await authAPI.updateProfile(data);
          const userData = response.data.data;
          set({ user: userData, loading: false });
          localStorage.setItem('user', JSON.stringify(userData));
        } catch (error) {
          console.error('Profile update failed:', error);
          set({ loading: false });
          throw error;
        }
      },
    }),
    {
      name: 'auth-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ user: state.user }),
    }
  )
);