import React from 'react';

export const SearchBar = ({
  placeholder = 'Search...',
  background = '#1e1e3a',
  color = '#e0e0e0',
  borderColor = '#3a3a5c',
  fontSize = 14,
  borderRadius = 999,
}) => {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        background,
        color,
        border: `1px solid ${borderColor}`,
        borderRadius: `${borderRadius}px`,
        padding: '0 12px',
        boxSizing: 'border-box',
        fontSize: `${fontSize}px`,
        fontFamily: 'inherit',
        overflow: 'hidden',
        pointerEvents: 'none',
        userSelect: 'none',
      }}
    >
      <svg
        width="1.1em"
        height="1.1em"
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
        style={{ flexShrink: 0, opacity: 0.75 }}
      >
        <path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z" />
      </svg>
      <span
        style={{
          overflow: 'hidden',
          whiteSpace: 'nowrap',
          textOverflow: 'ellipsis',
          opacity: 0.7,
        }}
      >
        {placeholder}
      </span>
    </div>
  );
};
