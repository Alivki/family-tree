import { queryOptions } from '@tanstack/react-query';
import { api } from '@/lib/api';

export const meQuery = queryOptions({
  queryKey: ['me'] as const,
  queryFn: async () => {
    const res = await api.api.me.$get();
    if (res.status === 401) return null;
    if (!res.ok) throw new Error(`failed to load session: ${res.status}`);
    return res.json();
  },
  staleTime: 60_000,
});
