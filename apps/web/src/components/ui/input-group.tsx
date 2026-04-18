import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';
import { Button, type ButtonProps } from '@/components/ui/button';

const InputGroup = React.forwardRef<HTMLDivElement, React.ComponentProps<'div'>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      data-slot="input-group"
      role="group"
      className={cn(
        'group/input-group relative isolate flex w-full min-w-0 items-center rounded-md border border-input bg-transparent text-sm shadow-sm transition-colors',
        'focus-within:ring-1 focus-within:ring-ring',
        'has-[[data-slot=input-group-control][aria-invalid=true]]:border-destructive',
        'has-[[data-slot=input-group-control][aria-invalid=true]]:focus-within:ring-destructive',
        'has-[[data-align=block-start]]:flex-col has-[[data-align=block-end]]:flex-col',
        className,
      )}
      {...props}
    />
  ),
);
InputGroup.displayName = 'InputGroup';

const InputGroupInput = React.forwardRef<HTMLInputElement, React.ComponentProps<'input'>>(
  ({ className, type, ...props }, ref) => (
    <input
      ref={ref}
      type={type}
      data-slot="input-group-control"
      className={cn(
        'flex h-9 w-full min-w-0 flex-1 bg-transparent px-3 py-1 text-sm outline-none',
        'placeholder:text-muted-foreground',
        'disabled:cursor-not-allowed disabled:opacity-50',
        'file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground',
        className,
      )}
      {...props}
    />
  ),
);
InputGroupInput.displayName = 'InputGroupInput';

const InputGroupTextarea = React.forwardRef<
  HTMLTextAreaElement,
  React.ComponentProps<'textarea'>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    data-slot="input-group-control"
    className={cn(
      'flex min-h-[60px] w-full min-w-0 flex-1 resize-none bg-transparent px-3 py-2 text-sm outline-none',
      'placeholder:text-muted-foreground',
      'disabled:cursor-not-allowed disabled:opacity-50',
      className,
    )}
    {...props}
  />
));
InputGroupTextarea.displayName = 'InputGroupTextarea';

type InputGroupAddonAlign = 'inline-start' | 'inline-end' | 'block-start' | 'block-end';

interface InputGroupAddonProps extends React.ComponentProps<'div'> {
  align?: InputGroupAddonAlign;
}

const InputGroupAddon = React.forwardRef<HTMLDivElement, InputGroupAddonProps>(
  ({ className, align = 'inline-start', ...props }, ref) => (
    <div
      ref={ref}
      data-slot="input-group-addon"
      data-align={align}
      className={cn(
        'flex shrink-0 items-center gap-1.5 text-muted-foreground',
        '[&_svg]:size-4 [&_svg]:shrink-0',
        align === 'inline-start' && 'order-first pl-3',
        align === 'inline-end' && 'order-last pr-3',
        align === 'block-start' && 'order-first w-full border-b px-3 py-1.5',
        align === 'block-end' && 'order-last w-full border-t px-3 py-1.5',
        className,
      )}
      {...props}
    />
  ),
);
InputGroupAddon.displayName = 'InputGroupAddon';

const inputGroupButtonVariants = cva('', {
  variants: {
    size: {
      xs: 'h-6 gap-1 px-2 text-xs has-[>svg]:px-1.5',
      sm: 'h-7 gap-1.5 px-2.5 text-xs has-[>svg]:px-2',
      'icon-xs': 'size-6 p-0',
      'icon-sm': 'size-7 p-0',
    },
  },
  defaultVariants: { size: 'xs' },
});

interface InputGroupButtonProps
  extends Omit<ButtonProps, 'size'>,
    VariantProps<typeof inputGroupButtonVariants> {}

const InputGroupButton = React.forwardRef<HTMLButtonElement, InputGroupButtonProps>(
  ({ className, variant = 'ghost', size = 'xs', ...props }, ref) => (
    <Button
      ref={ref}
      variant={variant}
      className={cn(inputGroupButtonVariants({ size }), className)}
      {...props}
    />
  ),
);
InputGroupButton.displayName = 'InputGroupButton';

const InputGroupText = React.forwardRef<HTMLSpanElement, React.ComponentProps<'span'>>(
  ({ className, ...props }, ref) => (
    <span
      ref={ref}
      className={cn(
        'flex items-center gap-1.5 text-sm text-muted-foreground [&_svg]:size-4 [&_svg]:shrink-0',
        className,
      )}
      {...props}
    />
  ),
);
InputGroupText.displayName = 'InputGroupText';

export {
  InputGroup,
  InputGroupInput,
  InputGroupTextarea,
  InputGroupAddon,
  InputGroupButton,
  InputGroupText,
};
