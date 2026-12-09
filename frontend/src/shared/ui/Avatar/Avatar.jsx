import styles from './Avatar.module.css';

function getInitials(name = '') {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || '?';
}

export function Avatar({
  src,
  name = '',
  size = 'md',
  className = '',
}) {
  const classNames = [styles.avatar, styles[size] || styles.md, className].filter(Boolean).join(' ');

  return (
    <span className={classNames} aria-label={name || 'Аватар'} role="img">
      {src
        ? <img src={src} alt="" />
        : <span aria-hidden="true">{getInitials(name)}</span>}
    </span>
  );
}
