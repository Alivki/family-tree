import type { ReactNode } from 'react';
import { Label } from '@/components/ui/label';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from '@/components/ui/input-group';
import { cn } from '@/lib/utils';
import { useFieldContext } from './context';
import { FieldErrors } from './field-errors';

interface TextFieldProps {
  label: string;
  placeholder?: string;
  type?: React.HTMLInputTypeAttribute;
  autoComplete?: string;
  className?: string;
  startAdornment?: ReactNode;
  endAdornment?: ReactNode;
}

export function TextField({
  label,
  placeholder,
  type = 'text',
  autoComplete,
  className,
  startAdornment,
  endAdornment,
}: TextFieldProps) {
  const field = useFieldContext<string>();
  const isTouched = field.state.meta.isTouched;
  const hasError = isTouched && field.state.meta.errors.length > 0;
  const errorsToShow = isTouched ? field.state.meta.errors : [];

  return (
    <div className={cn('space-y-2', className)}>
      <Label htmlFor={field.name}>{label}</Label>
      <InputGroup>
        <InputGroupInput
          id={field.name}
          name={field.name}
          type={type}
          placeholder={placeholder}
          autoComplete={autoComplete}
          value={field.state.value}
          onBlur={field.handleBlur}
          onChange={(e) => field.handleChange(e.target.value)}
          aria-invalid={hasError}
          aria-describedby={hasError ? `${field.name}-error` : undefined}
        />
        {startAdornment && (
          <InputGroupAddon align="inline-start">{startAdornment}</InputGroupAddon>
        )}
        {endAdornment && (
          <InputGroupAddon align="inline-end">{endAdornment}</InputGroupAddon>
        )}
      </InputGroup>
      <FieldErrors id={`${field.name}-error`} errors={errorsToShow} />
    </div>
  );
}
