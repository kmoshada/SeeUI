import React from 'react';
import { IconGlyph } from './IconGlyph';

export const Icon = ({ icon = 'star', color = '#e0e0e0', size = 36 }) => {
  const numeric = Number(size);
  const iconSize = Number.isFinite(numeric) ? Math.max(numeric, 1) : 36;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color,
        overflow: 'hidden',
        pointerEvents: 'none',
        userSelect: 'none',
      }}
    >
      <IconGlyph name={icon} size={iconSize} />
    </div>
  );
};
