import React from 'react';

export const Link = ({
  text = 'Learn more',
  color = '#a855f7',
  fontSize = 15,
  underline = true,
}) => {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        color,
        fontSize: `${fontSize}px`,
        fontFamily: 'inherit',
        fontWeight: 600,
        textDecoration: underline ? 'underline' : 'none',
        overflow: 'hidden',
        whiteSpace: 'nowrap',
        textOverflow: 'ellipsis',
        pointerEvents: 'none',
        userSelect: 'none',
      }}
    >
      {text}
    </div>
  );
};
