import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { useFieldContext } from './context';
import { FieldErrors } from './field-errors';

interface SwitchFieldProps {
  label: string;
  description?: string;
  className?: string;
}

export function SwitchField({ label, description, className }: SwitchFieldProps) {
  const field = useFieldContext<boolean>();
  const isTouched = field.state.meta.isTouched;
  const hasError = isTouched && field.state.meta.errors.length > 0;
  const errorsToShow = isTouched ? field.state.meta.errors : [];

  return (
    <div className={cn('space-y-2', className)}>
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-0.5">
          <Label htmlFor={field.name}>{label}</Label>
          {description && (
            <p className="text-xs text-muted-foreground">{description}</p>
          )}
        </div>
        <Switch
          id={field.name}
          checked={field.state.value}
          onCheckedChange={(v) => {
            field.handleChange(v);
            field.handleBlur();
          }}
          onBlur={field.handleBlur}
          aria-invalid={hasError}
        />
      </div>
      <FieldErrors id={`${field.name}-error`} errors={errorsToShow} />
    </div>
  );
}
