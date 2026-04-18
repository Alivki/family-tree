import type { ReactNode } from 'react';
import { Button, type ButtonProps } from '@/components/ui/button';
import { useFormContext } from './context';

interface SubmitButtonProps extends Omit<ButtonProps, 'type' | 'disabled'> {
  children: ReactNode;
  pendingLabel?: ReactNode;
}

export function SubmitButton({
  children,
  pendingLabel = 'Saving...',
  ...rest
}: SubmitButtonProps) {
  const form = useFormContext();
  return (
    <form.Subscribe selector={(s) => [s.canSubmit, s.isSubmitting] as const}>
      {([canSubmit, isSubmitting]) => (
        <Button type="submit" disabled={!canSubmit || isSubmitting} {...rest}>
          {isSubmitting ? pendingLabel : children}
        </Button>
      )}
    </form.Subscribe>
  );
}
