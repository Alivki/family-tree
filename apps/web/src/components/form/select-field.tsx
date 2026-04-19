import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { useFieldContext } from './context';
import { FieldErrors } from './field-errors';

interface SelectFieldProps {
  label: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  className?: string;
  placeholder?: string;
}

// Radix Select treats '' as "uncontrolled". We use a sentinel for the
// "no value" option so the component can stay controlled.
const EMPTY_VALUE = '__empty__';

export function SelectField({ label, options, className, placeholder }: SelectFieldProps) {
  const field = useFieldContext<string>();
  const isTouched = field.state.meta.isTouched;
  const errorsToShow = isTouched ? field.state.meta.errors : [];
  const value = field.state.value ?? '';

  return (
    <div className={cn('space-y-2', className)}>
      <Label htmlFor={field.name}>{label}</Label>
      <Select
        value={value === '' ? EMPTY_VALUE : value}
        onValueChange={(v) => field.handleChange(v === EMPTY_VALUE ? '' : v)}
      >
        <SelectTrigger
          id={field.name}
          onBlur={field.handleBlur}
          aria-invalid={errorsToShow.length > 0}
        >
          <SelectValue placeholder={placeholder ?? '—'} />
        </SelectTrigger>
        <SelectContent>
          {placeholder && <SelectItem value={EMPTY_VALUE}>{placeholder}</SelectItem>}
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value === '' ? EMPTY_VALUE : o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <FieldErrors id={`${field.name}-error`} errors={errorsToShow} />
    </div>
  );
}
