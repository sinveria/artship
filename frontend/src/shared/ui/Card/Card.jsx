import styles from './Card.module.css';

export function Card({
  as: Element = 'div',
  padding = 'md',
  interactive = false,
  className = '',
  children,
  ...props
}) {
  const classNames = [
    styles.card,
    styles[padding] || styles.md,
    interactive ? styles.interactive : '',
    className,
  ].filter(Boolean).join(' ');

  return <Element {...props} className={classNames}>{children}</Element>;
}
