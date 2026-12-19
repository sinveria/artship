import styles from './Button.module.css';

export function Button({
  as: Element = 'button',
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  loading = false,
  disabled = false,
  fullWidth = false,
  className = '',
  ...props
}) {
  const classNames = [
    styles.button,
    styles[variant] || styles.primary,
    styles[size] || styles.md,
    fullWidth ? styles.fullWidth : '',
    className,
  ].filter(Boolean).join(' ');

  const nativeButtonProps = Element === 'button'
    ? { type, disabled: disabled || loading, 'aria-busy': loading || undefined }
    : {};

  return (
    <Element {...props} {...nativeButtonProps} className={classNames}>
      {loading && <span className={styles.spinner} aria-hidden="true" />}
      {children}
    </Element>
  );
}
