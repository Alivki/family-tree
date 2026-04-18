import { createFileRoute, redirect } from '@tanstack/react-router';

export const Route = createFileRoute('/trees/$treeId/')({
  beforeLoad: ({ params }) => {
    throw redirect({ to: '/trees/$treeId/canvas', params: { treeId: params.treeId } });
  },
});
