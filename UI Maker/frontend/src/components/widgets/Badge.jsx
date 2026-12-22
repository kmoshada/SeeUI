import React from 'react';

export const Badge = ({
  label = 'New',
  background = '#8a2be2',
  color = '#ffffff',
  fontSize = 12,
  borderRadius = 999,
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
        fontSize: `${fontSize}px`,
        fontWeight: 700,
        fontFamily: 'inherit',
        borderRadius: `${borderRadius}px`,
        padding: '0 8px',
        boxSizing: 'border-box',
        overflow: 'hidden',
        whiteSpace: 'nowrap',
        textOverflow: 'ellipsis',
        pointerEvents: 'none',
        userSelect: 'none',
      }}
    >
      {label}
    </div>
  );
};
