import React from 'react';

export const Button = ({
  label = 'Button',
  background = '#8a2be2',
  color = '#ffffff',
  fontSize = 16,
  borderRadius = 8,
}) => {
  return (
    <button
      type="button"
      tabIndex={-1}
      style={{
        width: '100%',
        height: '100%',
        background,
        color,
        fontSize: `${fontSize}px`,
        fontWeight: 600,
        fontFamily: 'inherit',
        border: 'none',
        borderRadius: `${borderRadius}px`,
        padding: 0,
        overflow: 'hidden',
        whiteSpace: 'nowrap',
        textOverflow: 'ellipsis',
        pointerEvents: 'none',
        userSelect: 'none',
      }}
    >
      {label}
    </button>
  );
};
