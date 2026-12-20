import styles from './MasonryGrid.module.css';

export function MasonryGrid({ children, className = '' }) {
  return <div className={`${styles.grid} ${className}`.trim()}>{children}</div>;
}
