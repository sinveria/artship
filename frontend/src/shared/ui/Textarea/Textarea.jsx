import { useId } from 'react';
import styles from './Textarea.module.css';

export function Textarea({
  id,
  label,
  hint,
  error,
  required = false,
  className = '',
  rows = 4,
  ...props
}) {
  const generatedId = useId();
  const fieldId = id || generatedId;
  const messageId = error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined;

  return (
    <div className={`${styles.field} ${className}`.trim()}>
      {label && (
        <label className={styles.label} htmlFor={fieldId}>
          {label}{required && <span className={styles.required}> *</span>}
        </label>
      )}
      <textarea
        {...props}
        id={fieldId}
        rows={rows}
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
