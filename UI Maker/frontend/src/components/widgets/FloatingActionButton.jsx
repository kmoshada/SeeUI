import React from 'react';
import { IconGlyph } from './IconGlyph';

export const FloatingActionButton = ({
  icon = 'add',
  background = '#8a2be2',
  color = '#ffffff',
  borderRadius = 16,
}) => {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background,
        color,
        borderRadius: `${borderRadius}px`,
        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.35)',
        overflow: 'hidden',
        pointerEvents: 'none',
        userSelect: 'none',
      }}
    >
      <IconGlyph
        name={icon}
        size={24}
        style={{ width: '50%', height: '50%', minWidth: 12, minHeight: 12, maxWidth: 48, maxHeight: 48 }}
      />
    </div>
  );
};
