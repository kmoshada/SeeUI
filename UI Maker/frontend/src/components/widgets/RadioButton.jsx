import React from 'react';

export const RadioButton = ({
  label = 'Radio option',
  checked = true,
  activeColor = '#8a2be2',
  color = '#e0e0e0',
  fontSize = 15,
}) => {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        color,
        fontSize: `${fontSize}px`,
        fontFamily: 'inherit',
        overflow: 'hidden',
        pointerEvents: 'none',
        userSelect: 'none',
      }}
    >
      <span
        style={{
          width: '1.15em',
          height: '1.15em',
          flexShrink: 0,
          borderRadius: '50%',
          border: `2px solid ${checked ? activeColor : '#6a6a8a'}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxSizing: 'border-box',
        }}
      >
        {checked && (
          <span
            style={{
              width: '0.52em',
              height: '0.52em',
              borderRadius: '50%',
              background: activeColor,
            }}
          />
        )}
      </span>
      <span
        style={{
          overflow: 'hidden',
          whiteSpace: 'nowrap',
          textOverflow: 'ellipsis',
        }}
      >
        {label}
      </span>
    </div>
  );
};
