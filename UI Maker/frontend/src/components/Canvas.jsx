import { useEffect, useState } from 'react';
import { useDroppable } from '@dnd-kit/core';
import {
  CANVAS_PRESETS,
  DEFAULT_CANVAS_HEIGHT,
  DEFAULT_CANVAS_WIDTH,
  MAX_CANVAS_SIZE,
  MIN_CANVAS_SIZE,
  SNAP_GRID,
  clampCanvasDimension,
} from '../lib/constants';
import { WidgetRenderer } from './WidgetRenderer';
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
  preview = false,
  snapToGrid = true,
  onSnapToGridChange,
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
    <main className={`workspace${preview ? ' is-preview' : ''}`}>
      <div className="canvas-column">
        {!preview && (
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
          <label className="canvas-snap-toggle" title={`Snap moves and resizes to ${SNAP_GRID}px grid`}>
            <input
              type="checkbox"
              className="checkbox-input"
              aria-label="Snap to grid"
              checked={snapToGrid}
              onChange={(event) => onSnapToGridChange?.(event.target.checked)}
            />
            <span>Snap {SNAP_GRID}px</span>
          </label>
        </form>
        )}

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
            className={`canvas-stage${isOver && !preview ? ' is-drop-target' : ''}${isEmpty ? ' is-empty' : ''}${snapToGrid && !preview ? ' is-grid' : ''}${preview ? ' is-preview' : ''}`}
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
            {preview
              ? components.map((component) => (
                  <div
                    key={component.id}
                    className="canvas-preview-item"
                    style={{
                      left: component.x,
                      top: component.y,
                      width: component.width,
                      height: component.height,
                    }}
                  >
                    <WidgetRenderer type={component.type} props={component.props} />
                  </div>
                ))
              : components.map((component) => (
                  <CanvasItem
                    key={component.id}
                    component={component}
                    selected={component.id === selectedId}
                    onSelect={onSelect}
                    onResize={onResize}
                    canvasWidth={canvasWidth}
                    canvasHeight={canvasHeight}
                    gridSize={snapToGrid ? SNAP_GRID : 1}
                  />
                ))}
          </div>
        </div>
      </div>
    </main>
  );
}
