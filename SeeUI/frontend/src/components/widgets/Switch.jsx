import React from 'react';

export const Switch = ({
  value = true,
  activeColor = '#8a2be2',
  inactiveColor = '#3a3a5c',
  thumbColor = '#ffffff',
}) => {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: value ? 'flex-end' : 'flex-start',
        padding: 4,
        boxSizing: 'border-box',
        borderRadius: 999,
        background: value ? activeColor : inactiveColor,
        pointerEvents: 'none',
        userSelect: 'none',
      }}
    >
      <span
        style={{
          height: '100%',
          maxWidth: '100%',
          aspectRatio: '1 / 1',
          borderRadius: '50%',
          background: thumbColor,
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.35)',
          flexShrink: 0,
        }}
      />
    </div>
  );
};
