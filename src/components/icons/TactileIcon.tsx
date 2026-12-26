import type { CSSProperties } from 'react';
import { getTactileIconSrc, type TactileIconName } from './tactileIconMeta';

export interface TactileIconProps {
  name: TactileIconName;
  size?: number;
  className?: string;
  style?: CSSProperties;
  label?: string;
  eager?: boolean;
}

export function TactileIcon({
  name,
  size = 24,
  className,
  style,
  label,
  eager = false,
}: TactileIconProps) {
  return (
    <img
      src={getTactileIconSrc(name)}
      alt={label ?? ''}
      aria-hidden={label ? undefined : true}
      width={size}
      height={size}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      draggable={false}
      className={className}
      style={{
        width: size,
        height: size,
        objectFit: 'contain',
        display: 'block',
        flexShrink: 0,
        userSelect: 'none',
        pointerEvents: 'none',
        ...style,
      }}
    />
  );
}
