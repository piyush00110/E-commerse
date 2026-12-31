'use client';
import { useQuery } from '@tanstack/react-query';
import { categoryAPI } from '@/services/api';

export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    queryFn: () => categoryAPI.getAll(),
    select: (data) => data.data,
    staleTime: 60 * 1000,
  });
}