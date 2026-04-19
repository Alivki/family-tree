import { useState, type ReactNode } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Label } from '@/components/ui/label';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ui/input-group';
import { cn } from '@/lib/utils';
import { useFieldContext } from './context';
import { FieldErrors } from './field-errors';

interface PasswordFieldProps {
  label: string;
  placeholder?: string;
  autoComplete?: 'current-password' | 'new-password';
  className?: string;
  startAdornment?: ReactNode;
}

export function PasswordField({
  label,
  placeholder,
  autoComplete = 'current-password',
  className,
  startAdornment,
}: PasswordFieldProps) {
  const field = useFieldContext<string>();
  const [show, setShow] = useState(false);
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
          type={show ? 'text' : 'password'}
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
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            type="button"
            size="icon-xs"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? 'Skjul passord' : 'Vis passord'}
            aria-pressed={show}
          >
            {show ? <EyeOff /> : <Eye />}
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
      <FieldErrors id={`${field.name}-error`} errors={errorsToShow} />
    </div>
  );
}
