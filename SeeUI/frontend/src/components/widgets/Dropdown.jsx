import React from 'react';

function normalizeOptions(options) {
  const source = Array.isArray(options)
    ? options
    : String(options ?? '')
        .split(',')
        .map((item) => item.trim());
  const unique = [];
  for (const item of source) {
    const cleaned = String(item).trim();
    if (cleaned && !unique.includes(cleaned)) unique.push(cleaned);
  }
  return unique.length ? unique : ['Option 1', 'Option 2', 'Option 3'];
}

export const Dropdown = ({
  options = ['Option 1', 'Option 2', 'Option 3'],
  value = 'Option 1',
  background = '#1e1e3a',
  color = '#e0e0e0',
  borderColor = '#3a3a5c',
  borderRadius = 8,
  fontSize = 14,
}) => {
  const list = normalizeOptions(options);
  const selected = list.includes(value) ? value : list[0];

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 6,
        padding: '0 10px',
        boxSizing: 'border-box',
        background,
        color,
        border: `1px solid ${borderColor}`,
        borderRadius: `${borderRadius}px`,
        fontSize: `${fontSize}px`,
        overflow: 'hidden',
        pointerEvents: 'none',
        userSelect: 'none',
      }}
    >
      <span
        style={{
          minWidth: 0,
          overflow: 'hidden',
          whiteSpace: 'nowrap',
          textOverflow: 'ellipsis',
        }}
      >
        {selected}
      </span>
      <span
        aria-hidden="true"
        style={{
          fontSize: '0.75em',
          lineHeight: 1,
          opacity: 0.7,
          flexShrink: 0,
        }}
      >
        ▾
      </span>
    </div>
  );
};
