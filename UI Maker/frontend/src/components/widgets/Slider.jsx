import React from 'react';
import { clamp } from '../../lib/utils';

export const Slider = ({
  value = 50,
  min = 0,
  max = 100,
  activeColor = '#8a2be2',
  inactiveColor = '#3a3a5c',
}) => {
  const low = Number.isFinite(Number(min)) ? Number(min) : 0;
  const rawHigh = Number.isFinite(Number(max)) ? Number(max) : 100;
  const high = rawHigh > low ? rawHigh : low + 1;
  const current = clamp(Number.isFinite(Number(value)) ? Number(value) : 50, low, high);
  const percent = ((current - low) / (high - low)) * 100;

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
          position: 'relative',
          width: '100%',
          height: 6,
          borderRadius: 3,
          background: inactiveColor,
        }}
      >
        <div
          style={{
            width: `${percent}%`,
            height: '100%',
            borderRadius: 3,
            background: activeColor,
          }}
        />
        <span
          style={{
            position: 'absolute',
            top: '50%',
            left: `${percent}%`,
            transform: 'translate(-50%, -50%)',
            width: 20,
            height: 20,
            borderRadius: '50%',
            background: activeColor,
            border: '2px solid #ffffff',
            boxSizing: 'border-box',
            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.35)',
          }}
        />
      </div>
    </div>
  );
};
