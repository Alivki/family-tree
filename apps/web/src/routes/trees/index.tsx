import { createFileRoute, redirect } from '@tanstack/react-router';

export const Route = createFileRoute('/trees/')({
  beforeLoad: () => {
    throw redirect({ to: '/' });
  },
});
