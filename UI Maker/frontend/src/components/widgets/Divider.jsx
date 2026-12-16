import React from 'react';

export const Divider = ({ color = '#3a3a5c', thickness = 2 }) => {
  const numeric = Number(thickness);
  const lineWidth = Number.isFinite(numeric) ? Math.max(numeric, 1) : 2;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        pointerEvents: 'none',
        userSelect: 'none',
      }}
    >
      <div
        style={{
          width: '100%',
          height: `${lineWidth}px`,
          borderRadius: `${lineWidth / 2}px`,
          background: color,
        }}
      />
    </div>
  );
};
