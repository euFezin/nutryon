import { useId, type InputHTMLAttributes, type ReactNode } from 'react';
import styles from './Input.module.css';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  unit?: string;
  endAdornment?: ReactNode;
}

export function Input({
  label,
  hint,
  error,
  unit,
  endAdornment,
  id,
  className = '',
  ...props
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  const inputClasses = [
    styles.input,
    unit ? styles.hasUnit : '',
    endAdornment ? styles.hasEndAdornment : '',
    error ? styles.hasError : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={styles.field}>
      {label && (
        <label htmlFor={inputId} className={styles.label}>
          {label}
        </label>
      )}
      <div className={styles.inputWrap}>
        <input id={inputId} className={inputClasses} aria-invalid={Boolean(error)} {...props} />
        {unit && <span className={styles.unit}>{unit}</span>}
        {endAdornment && <span className={styles.endAdornment}>{endAdornment}</span>}
      </div>
      {error ? (
        <span className={styles.error} role="alert">
          {error}
        </span>
      ) : (
        hint && <span className={styles.hint}>{hint}</span>
      )}
    </div>
  );
}
