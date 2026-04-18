interface FieldErrorsProps {
  id?: string;
  errors: ReadonlyArray<unknown>;
}

function toMessage(err: unknown): string {
  if (err == null) return '';
  if (typeof err === 'string') return err;
  if (typeof err === 'object' && 'message' in err && typeof err.message === 'string') {
    return err.message;
  }
  return String(err);
}

export function FieldErrors({ id, errors }: FieldErrorsProps) {
  if (errors.length === 0) return null;
  return (
    <ul id={id} className="space-y-1 text-xs text-destructive">
      {errors.map((err, i) => {
        const msg = toMessage(err);
        if (!msg) return null;
        return <li key={`${i}-${msg}`}>{msg}</li>;
      })}
    </ul>
  );
}
