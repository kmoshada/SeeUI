import React from 'react';

export const Rectangle = ({ background = '#8a2be2', borderRadius = 12 }) => {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        background,
        borderRadius: `${borderRadius}px`,
        pointerEvents: 'none',
        userSelect: 'none',
      }}
    />
  );
};
