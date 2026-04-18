import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type {
  CreateTreeInput,
  LinkPeopleRequest,
  PatchTreeInput,
  QuickAddRequest,
} from '@repo/api/schemas';
import { api } from '@/lib/api';

const TREES_KEY = ['trees'] as const;

export const treesQuery = queryOptions({
  queryKey: TREES_KEY,
  queryFn: async () => {
    const res = await api.api.trees.$get();
    if (!res.ok) throw new Error(`failed to load trees: ${res.status}`);
    return res.json();
  },
});

export const treeQuery = (id: string) =>
  queryOptions({
    queryKey: ['tree', id] as const,
    queryFn: async () => {
      const res = await api.api.trees[':id'].$get({ param: { id } });
      if (!res.ok) throw new Error(`failed to load tree ${id}: ${res.status}`);
      return res.json();
    },
  });

export const peopleQuery = (treeId: string) =>
  queryOptions({
    queryKey: ['tree', treeId, 'people'] as const,
    queryFn: async () => {
      const res = await api.api.trees[':id'].people.$get({
        param: { id: treeId },
        query: { since: '0' },
      });
      if (!res.ok) throw new Error(`failed to load people: ${res.status}`);
      return res.json();
    },
  });

export const familiesQuery = (treeId: string) =>
  queryOptions({
    queryKey: ['tree', treeId, 'families'] as const,
    queryFn: async () => {
      const res = await api.api.trees[':id'].families.$get({
        param: { id: treeId },
        query: { since: '0' },
      });
      if (!res.ok) throw new Error(`failed to load families: ${res.status}`);
      return res.json();
    },
  });

export const childrenQuery = (treeId: string) =>
  queryOptions({
    queryKey: ['tree', treeId, 'children'] as const,
    queryFn: async () => {
      const res = await api.api.trees[':id'].children.$get({ param: { id: treeId } });
      if (!res.ok) throw new Error(`failed to load children: ${res.status}`);
      return res.json();
    },
  });

export const mediaQuery = (treeId: string) =>
  queryOptions({
    queryKey: ['tree', treeId, 'media'] as const,
    queryFn: async () => {
      const res = await api.api.trees[':id'].media.$get({ param: { id: treeId } });
      if (!res.ok) throw new Error(`failed to load media: ${res.status}`);
      return res.json();
    },
  });

export interface ActivityFiltersInput {
  treeIds?: string[];
  search?: string;
  sortBy?: 'at' | 'treeName' | 'actorName' | 'entityKind' | 'targetName';
  sortDir?: 'asc' | 'desc';
  type?: 'all' | 'create' | 'edit';
  limit?: number;
}

function normalizeActivityFilters(f: ActivityFiltersInput) {
  return {
    treeIds:
      f.treeIds && f.treeIds.length > 0 ? f.treeIds.slice().sort().join(',') : undefined,
    search: f.search?.trim() || undefined,
    sortBy: f.sortBy ?? 'at',
    sortDir: f.sortDir ?? 'desc',
    type: f.type ?? 'all',
    limit: f.limit,
  };
}

export const treeActivityQuery = (treeId: string) =>
  queryOptions({
    queryKey: ['tree', treeId, 'activity'] as const,
    queryFn: async () => {
      const res = await api.api.trees[':id'].activity.$get({
        param: { id: treeId },
        query: {},
      });
      if (!res.ok) throw new Error(`failed to load activity: ${res.status}`);
      return res.json();
    },
  });

export const userActivityQuery = queryOptions({
  queryKey: ['activity'] as const,
  queryFn: async () => {
    const res = await api.api.activity.$get({ query: {} });
    if (!res.ok) throw new Error(`failed to load activity: ${res.status}`);
    return res.json();
  },
});

export const userActivityFilteredQuery = (input: ActivityFiltersInput) => {
  const f = normalizeActivityFilters(input);
  return queryOptions({
    queryKey: ['activity', f] as const,
    queryFn: async () => {
      const res = await api.api.activity.$get({
        query: {
          treeIds: f.treeIds,
          search: f.search,
          sortBy: f.sortBy,
          sortDir: f.sortDir,
          type: f.type,
          limit: f.limit != null ? String(f.limit) : undefined,
        },
      });
      if (!res.ok) throw new Error(`failed to load activity: ${res.status}`);
      return res.json();
    },
  });
};

export function invalidateTree(qc: ReturnType<typeof useQueryClient>, treeId: string) {
  qc.invalidateQueries({ queryKey: ['tree', treeId] });
}

export function useCreateTree() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateTreeInput) => {
      const res = await api.api.trees.$post({ json: input });
      if (!res.ok) throw new Error(`failed to create tree: ${res.status}`);
      return res.json();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: TREES_KEY }),
  });
}

export function useDeleteTree() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await api.api.trees[':id'].$delete({ param: { id } });
      if (!res.ok) throw new Error(`failed to delete tree: ${res.status}`);
      return res.json();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: TREES_KEY }),
  });
}

export function usePatchTree(treeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: PatchTreeInput) => {
      const res = await api.api.trees[':id'].$patch({
        param: { id: treeId },
        json: input,
      });
      if (!res.ok) throw new Error(`failed to update tree: ${res.status}`);
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tree', treeId] });
      qc.invalidateQueries({ queryKey: TREES_KEY });
    },
  });
}

export function useLinkPeople(treeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: LinkPeopleRequest) => {
      const res = await api.api.trees[':id'].link.$post({
        param: { id: treeId },
        json: input,
      });
      if (!res.ok) {
        const body = (await res.json()) as { error: string };
        throw new Error(body.error);
      }
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tree', treeId, 'people'] });
      qc.invalidateQueries({ queryKey: ['tree', treeId, 'families'] });
      qc.invalidateQueries({ queryKey: ['tree', treeId, 'children'] });
    },
  });
}

export function useQuickAdd(treeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: QuickAddRequest) => {
      const res = await api.api.trees[':id']['quick-add'].$post({
        param: { id: treeId },
        json: input,
      });
      if (!res.ok) {
        const body = (await res.json()) as { error: string };
        throw new Error(body.error);
      }
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tree', treeId, 'people'] });
      qc.invalidateQueries({ queryKey: ['tree', treeId, 'families'] });
      qc.invalidateQueries({ queryKey: ['tree', treeId, 'children'] });
    },
  });
}
