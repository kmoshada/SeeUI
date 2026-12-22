import React from 'react';

export const AppBar = ({
  title = 'App title',
  background = '#1e1e3a',
  color = '#ffffff',
  fontSize = 20,
  borderRadius = 12,
}) => {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        background,
        color,
        fontSize: `${fontSize}px`,
        fontWeight: 700,
        fontFamily: 'inherit',
        borderRadius: `${borderRadius}px`,
        padding: '0 16px',
        boxSizing: 'border-box',
        overflow: 'hidden',
        whiteSpace: 'nowrap',
        textOverflow: 'ellipsis',
        pointerEvents: 'none',
        userSelect: 'none',
      }}
    >
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{title}</span>
    </div>
  );
};
