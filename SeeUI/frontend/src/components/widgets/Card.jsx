import React from 'react';

export const Card = ({
  title = 'Card title',
  subtitle = 'Supporting text goes here',
  background = '#1e1e3a',
  color = '#e0e0e0',
  subtitleColor = '#9a9ab5',
  fontSize = 16,
  borderRadius = 16,
  elevation = 4,
  padding = 16,
  gap = 6,
  subtitleLines = 2,
  lineHeight = 1.4,
}) => {
  const numericSize = Number(fontSize);
  const titleSize = Number.isFinite(numericSize) ? Math.max(numericSize, 6) : 16;
  const subtitleSize = Math.max(titleSize - 3, 6);
  const numericElevation = Number.isFinite(Number(elevation)) ? Math.max(Number(elevation), 0) : 4;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        gap: `${gap}px`,
        padding: `${padding}px`,
        boxSizing: 'border-box',
        borderRadius: `${borderRadius}px`,
        background,
        color,
        boxShadow: `0 ${numericElevation}px ${Math.max(numericElevation * 4, 2)}px rgba(0, 0, 0, 0.35)`,
        overflow: 'hidden',
        pointerEvents: 'none',
        userSelect: 'none',
      }}
    >
      <div
        style={{
          fontSize: `${titleSize}px`,
          fontWeight: 700,
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}
      >
        {title}
      </div>
      <div
        style={{
          color: subtitleColor,
          fontSize: `${subtitleSize}px`,
          lineHeight,
          display: '-webkit-box',
          WebkitLineClamp: subtitleLines,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
        }}
      >
        {subtitle}
      </div>
    </div>
  );
};
