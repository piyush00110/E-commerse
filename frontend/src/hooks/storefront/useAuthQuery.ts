'use client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { authAPI } from '@/services/api';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/context/ToastContext';

interface User {
  _id: string;
  name: string;
  email: string;
  role: string;
  avatar?: string;
  token?: string;
}

export function useAuth() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const { data: user, isLoading, refetch } = useQuery({
    queryKey: ['user'],
    queryFn: async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) return null;
      
      try {
        const response = await authAPI.getProfile();
        return response.data.data;
      } catch {
        // Fallback to localStorage
        const stored = localStorage.getItem('user');
        return stored ? JSON.parse(stored) : null;
      }
    },
    staleTime: 5 * 60 * 1000,
  });

  const login = useMutation({
    mutationFn: (data: { email: string; password: string }) => authAPI.login(data),
    onSuccess: (response) => {
      const userData = response.data.data;
      queryClient.setQueryData(['user'], userData);
      localStorage.setItem('user', JSON.stringify(userData));
      showToast('Welcome back!', 'success');
    },
    onError: (error: any) => {
      showToast(error.message || 'Login failed', 'error');
    },
  });

  const register = useMutation({
    mutationFn: (data: { name: string; email: string; password: string }) => authAPI.register(data),
    onSuccess: (response) => {
      const userData = response.data.data;
      queryClient.setQueryData(['user'], userData);
      localStorage.setItem('user', JSON.stringify(userData));
      showToast('Account created successfully!', 'success');
    },
    onError: (error: any) => {
      showToast(error.message || 'Registration failed', 'error');
    },
  });

  const logout = useMutation({
    mutationFn: async () => {
      await supabase.auth.signOut();
      localStorage.removeItem('user');
    },
    onSuccess: () => {
      queryClient.setQueryData(['user'], null);
      queryClient.invalidateQueries({ queryKey: ['cart'] });
      queryClient.invalidateQueries({ queryKey: ['wishlist'] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      showToast('Signed out successfully', 'success');
    },
  });

  const updateProfile = useMutation({
    mutationFn: (data: Partial<User>) => authAPI.updateProfile(data),
    onSuccess: (response) => {
      const userData = response.data.data;
      queryClient.setQueryData(['user'], userData);
      localStorage.setItem('user', JSON.stringify(userData));
      showToast('Profile updated', 'success');
    },
    onError: (error: any) => {
      showToast(error.message || 'Profile update failed', 'error');
    },
  });

  return {
    user,
    isLoading,
    refetch,
    login: login.mutateAsync,
    register: register.mutateAsync,
    logout: logout.mutateAsync,
    updateProfile: updateProfile.mutateAsync,
    isLoggingIn: login.isPending,
    isRegistering: register.isPending,
    isLoggingOut: logout.isPending,
    isUpdating: updateProfile.isPending,
  };
}