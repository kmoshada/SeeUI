import { iconPath } from '../../lib/icons';

export function IconGlyph({ name = 'star', size = 24, style }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      style={{ display: 'block', flexShrink: 0, ...style }}
    >
      <path d={iconPath(name)} />
    </svg>
  );
}
