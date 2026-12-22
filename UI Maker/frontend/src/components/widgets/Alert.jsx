import React from 'react';

export const Alert = ({
  message = 'This is an alert message.',
  background = '#2a1f4a',
  color = '#e0e0e0',
  accentColor = '#fbbf24',
  fontSize = 14,
  borderRadius = 12,
}) => {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        background,
        color,
        borderLeft: `4px solid ${accentColor}`,
        borderRadius: `${borderRadius}px`,
        padding: '0 12px',
        boxSizing: 'border-box',
        fontSize: `${fontSize}px`,
        fontFamily: 'inherit',
        lineHeight: 1.35,
        overflow: 'hidden',
        pointerEvents: 'none',
        userSelect: 'none',
      }}
    >
      <span
        style={{
          width: '8px',
          height: '8px',
          borderRadius: '50%',
          background: accentColor,
          flexShrink: 0,
        }}
      />
      <span
        style={{
          overflow: 'hidden',
          display: '-webkit-box',
          WebkitLineClamp: 3,
          WebkitBoxOrient: 'vertical',
        }}
      >
        {message}
      </span>
    </div>
  );
};
