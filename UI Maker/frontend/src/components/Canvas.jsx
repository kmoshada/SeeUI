import { useEffect, useState } from 'react';
import { useDroppable } from '@dnd-kit/core';
import {
  CANVAS_PRESETS,
  DEFAULT_CANVAS_HEIGHT,
  DEFAULT_CANVAS_WIDTH,
  MAX_CANVAS_SIZE,
  MIN_CANVAS_SIZE,
  clampCanvasDimension,
} from '../lib/constants';
import { formatDisplayNumber } from '../lib/utils';
import { CanvasItem } from './CanvasItem';

function parseDimension(raw, fallback) {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return fallback;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) return fallback;
  return clampCanvasDimension(parsed, fallback);
}

export function Canvas({
  components,
  selectedId,
  onSelect,
  onResize,
  canvasWidth = DEFAULT_CANVAS_WIDTH,
  canvasHeight = DEFAULT_CANVAS_HEIGHT,
  onCanvasSizeChange,
}) {
  const { setNodeRef, isOver } = useDroppable({ id: 'canvas' });
  const isEmpty = components.length === 0;
  const [widthDraft, setWidthDraft] = useState(formatDisplayNumber(canvasWidth));
  const [heightDraft, setHeightDraft] = useState(formatDisplayNumber(canvasHeight));

  useEffect(() => {
    setWidthDraft(formatDisplayNumber(canvasWidth));
    setHeightDraft(formatDisplayNumber(canvasHeight));
  }, [canvasWidth, canvasHeight]);

  const applySize = (widthValue, heightValue) => {
    const nextWidth = parseDimension(widthValue, canvasWidth);
    const nextHeight = parseDimension(heightValue, canvasHeight);
    setWidthDraft(formatDisplayNumber(nextWidth));
    setHeightDraft(formatDisplayNumber(nextHeight));
    if (nextWidth !== canvasWidth || nextHeight !== canvasHeight) {
      onCanvasSizeChange(nextWidth, nextHeight);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    applySize(widthDraft, heightDraft);
  };

  const handlePreset = (event) => {
    const preset = CANVAS_PRESETS.find((item) => item.id === event.target.value);
    if (!preset) return;
    applySize(preset.width, preset.height);
  };

  return (
    <main className="workspace">
      <div className="canvas-column">
        <form className="canvas-size-bar" onSubmit={handleSubmit}>
          <span className="canvas-size-kicker">Canvas size</span>
          <label className="canvas-size-field">
            <span>W</span>
            <input
              className="input canvas-size-input"
              type="number"
              aria-label="Canvas width"
              min={MIN_CANVAS_SIZE}
              max={MAX_CANVAS_SIZE}
              step="1"
              value={widthDraft}
              onChange={(event) => setWidthDraft(event.target.value)}
            />
          </label>
          <span className="canvas-size-times" aria-hidden="true">
            ×
          </span>
          <label className="canvas-size-field">
            <span>H</span>
            <input
              className="input canvas-size-input"
              type="number"
              aria-label="Canvas height"
              min={MIN_CANVAS_SIZE}
              max={MAX_CANVAS_SIZE}
              step="1"
              value={heightDraft}
              onChange={(event) => setHeightDraft(event.target.value)}
            />
          </label>
          <button type="submit" className="btn btn-ghost btn-small">
            Apply
          </button>
          <select
            className="input select-input canvas-preset-select"
            aria-label="Canvas presets"
            value=""
            onChange={handlePreset}
          >
            <option value="">Presets…</option>
            {CANVAS_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.label} ({preset.width} × {preset.height})
              </option>
            ))}
          </select>
        </form>

        <div className="canvas-frame">
          <div className="canvas-frame-bar">
            <span className="canvas-device-dot" />
            <span className="canvas-frame-title">Design Canvas</span>
            <span className="canvas-dimensions">
              {formatDisplayNumber(canvasWidth)} × {formatDisplayNumber(canvasHeight)}
            </span>
          </div>
          <div
            ref={setNodeRef}
            className={`canvas-stage${isOver ? ' is-drop-target' : ''}${isEmpty ? ' is-empty' : ''}`}
            style={{ width: canvasWidth, height: canvasHeight }}
            onPointerDown={(event) => {
              if (event.target === event.currentTarget) onSelect(null);
            }}
          >
            {isEmpty && (
              <div className="canvas-empty">
                <span className="canvas-empty-badge">Empty canvas</span>
                <p>Drag a widget from the toolbox and drop it anywhere on the canvas.</p>
                <span className="canvas-empty-hint">
                  Tip: press + on a widget tile to add it.
                </span>
              </div>
            )}
            {components.map((component) => (
              <CanvasItem
                key={component.id}
                component={component}
                selected={component.id === selectedId}
                onSelect={onSelect}
                onResize={onResize}
                canvasWidth={canvasWidth}
                canvasHeight={canvasHeight}
              />
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
