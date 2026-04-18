import { createFileRoute, Outlet, redirect } from '@tanstack/react-router';
import { meQuery } from '@/queries/me';

export const Route = createFileRoute('/trees/$treeId')({
  beforeLoad: async ({ context: { queryClient }, params }) => {
    const me = await queryClient.fetchQuery(meQuery);
    if (!me) {
      throw redirect({
        to: '/login',
        search: { redirect: `/trees/${params.treeId}/canvas` },
      });
    }
  },
  component: () => (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <Outlet />
    </div>
  ),
});
