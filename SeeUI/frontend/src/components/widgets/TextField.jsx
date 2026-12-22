import React from 'react';

export const TextField = ({
  placeholder = 'Type here...',
  background = '#2a003a',
  color = '#e0e0e0',
  borderColor = '#6a0dad',
  fontSize = 15,
  borderRadius = 6,
}) => {
  return (
    <input
      type="text"
      readOnly
      tabIndex={-1}
      placeholder={placeholder}
      style={{
        width: '100%',
        height: '100%',
        minWidth: 0,
        background,
        color,
        border: `1px solid ${borderColor}`,
        borderRadius: `${borderRadius}px`,
        fontSize: `${fontSize}px`,
        fontFamily: 'inherit',
        padding: '0 12px',
        outline: 'none',
        pointerEvents: 'none',
        userSelect: 'none',
      }}
    />
  );
};
