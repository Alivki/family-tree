import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { useFieldContext } from './context';
import { FieldErrors } from './field-errors';

interface SelectFieldProps {
  label: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  className?: string;
  placeholder?: string;
}

export function SelectField({ label, options, className, placeholder }: SelectFieldProps) {
  const field = useFieldContext<string>();
  const isTouched = field.state.meta.isTouched;
  const errorsToShow = isTouched ? field.state.meta.errors : [];

  return (
    <div className={cn('space-y-2', className)}>
      <Label htmlFor={field.name}>{label}</Label>
      <select
        id={field.name}
        name={field.name}
        value={field.state.value ?? ''}
        onBlur={field.handleBlur}
        onChange={(e) => field.handleChange(e.target.value)}
        className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      <FieldErrors id={`${field.name}-error`} errors={errorsToShow} />
    </div>
  );
}
