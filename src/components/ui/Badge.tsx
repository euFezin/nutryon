import type { HTMLAttributes } from 'react';
import styles from './Badge.module.css';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: 'brand' | 'neutral' | 'warning' | 'info';
}

export function Badge({ variant = 'brand', className = '', ...props }: BadgeProps) {
  return <span className={`${styles.badge} ${styles[variant]} ${className}`} {...props} />;
}
