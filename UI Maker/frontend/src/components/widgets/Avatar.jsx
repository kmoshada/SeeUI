import React from 'react';

export const Avatar = ({
  initials = 'AB',
  background = '#8a2be2',
  color = '#ffffff',
  fontSize = 22,
}) => {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: '50%',
        background,
        color,
        fontSize: `${fontSize}px`,
        fontWeight: 700,
        overflow: 'hidden',
        pointerEvents: 'none',
        userSelect: 'none',
      }}
    >
      <span
        style={{
          maxWidth: '100%',
          overflow: 'hidden',
          whiteSpace: 'nowrap',
          textOverflow: 'ellipsis',
        }}
      >
        {initials}
      </span>
    </div>
  );
};
