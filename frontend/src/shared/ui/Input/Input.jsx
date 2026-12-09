import { useId } from 'react';
import styles from './Input.module.css';

export function Input({
  id,
  label,
  hint,
  error,
  required = false,
  className = '',
  ...props
}) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const messageId = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;

  return (
    <div className={`${styles.field} ${className}`.trim()}>
      {label && (
        <label className={styles.label} htmlFor={inputId}>
          {label}{required && <span className={styles.required}> *</span>}
        </label>
      )}
      <input
        {...props}
        id={inputId}
        required={required}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={messageId}
        className={`${styles.control} ${error ? styles.invalid : ''}`}
      />
      {error && <p className={styles.error} id={messageId}>{error}</p>}
      {!error && hint && <p className={styles.hint} id={messageId}>{hint}</p>}
    </div>
  );
}
