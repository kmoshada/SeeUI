import { useEffect, useRef, useState } from 'react';
import { useDroppable } from '@dnd-kit/core';
import {
  CANVAS_PRESETS,
  DEFAULT_CANVAS_HEIGHT,
  DEFAULT_CANVAS_WIDTH,
  MAX_CANVAS_SIZE,
  MAX_ZOOM,
  MIN_CANVAS_SIZE,
  MIN_ZOOM,
  SNAP_GRID,
  clampCanvasDimension,
} from '../lib/constants';
import { WidgetRenderer } from './WidgetRenderer';
import { clamp, formatDisplayNumber } from '../lib/utils';
import { CanvasItem } from './CanvasItem';

function parseDimension(raw, fallback) {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return fallback;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) return fallback;
  return clampCanvasDimension(parsed, fallback);
}

function clampZoom(value) {
  if (!Number.isFinite(value)) return 1;
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(value * 100) / 100));
}

function intersects(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

export function Canvas({
  components,
  selectedId = null,
  selectedIds = null,
  onSelect,
  onSelectMany,
  onResize,
  canvasWidth = DEFAULT_CANVAS_WIDTH,
  canvasHeight = DEFAULT_CANVAS_HEIGHT,
  onCanvasSizeChange,
  preview = false,
  snapToGrid = true,
  onSnapToGridChange,
  zoom = 1,
  onZoomChange,
}) {
  const { setNodeRef, isOver } = useDroppable({ id: 'canvas' });
  const workspaceRef = useRef(null);
  const marqueeCleanupRef = useRef(null);
  const isEmpty = components.length === 0;
  const activeSelection = selectedIds ?? (selectedId ? [selectedId] : []);
  const primaryId = activeSelection[activeSelection.length - 1] ?? null;
  const [widthDraft, setWidthDraft] = useState(formatDisplayNumber(canvasWidth));
  const [heightDraft, setHeightDraft] = useState(formatDisplayNumber(canvasHeight));
  const [marquee, setMarquee] = useState(null);

  useEffect(() => {
    setWidthDraft(formatDisplayNumber(canvasWidth));
    setHeightDraft(formatDisplayNumber(canvasHeight));
  }, [canvasWidth, canvasHeight]);

  useEffect(() => {
    return () => {
      if (marqueeCleanupRef.current) marqueeCleanupRef.current();
    };
  }, []);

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

  const safeZoom = clampZoom(zoom);

  const changeZoom = (next) => {
    onZoomChange?.(clampZoom(next));
  };

  const handleZoomBy = (step) => {
    changeZoom(safeZoom + step);
  };

  const handleFitToScreen = () => {
    const node = workspaceRef.current;
    if (!node || !node.clientWidth || !node.clientHeight) {
      changeZoom(1);
      return;
    }
    const availableWidth = Math.max(node.clientWidth - 96, 60);
    const availableHeight = Math.max(node.clientHeight - 150, 60);
    changeZoom(
      Math.min(availableWidth / canvasWidth, availableHeight / canvasHeight, 1.5)
    );
  };

  useEffect(() => {
    const node = workspaceRef.current;
    if (!node) return undefined;
    const handleWheel = (event) => {
      if (!(event.ctrlKey || event.metaKey)) return;
      event.preventDefault();
      onZoomChange?.(clampZoom(safeZoom + (event.deltaY < 0 ? 0.1 : -0.1)));
    };
    node.addEventListener('wheel', handleWheel, { passive: false });
    return () => node.removeEventListener('wheel', handleWheel);
  }, [onZoomChange, safeZoom]);

  const handleStagePointerDown = (event) => {
    if (event.target !== event.currentTarget || preview || event.button !== 0) return;
    event.preventDefault();
    const stage = event.currentTarget;
    const rect = stage.getBoundingClientRect();
    const scaleX = rect.width / Math.max(canvasWidth, 1) || safeZoom;
    const scaleY = rect.height / Math.max(canvasHeight, 1) || safeZoom;
    const additive = event.shiftKey || event.metaKey;
    if (!additive) onSelect?.(null, event);

    const state = {
      startX: (event.clientX - rect.left) / scaleX,
      startY: (event.clientY - rect.top) / scaleY,
      currentX: 0,
      currentY: 0,
      additive,
      moved: false,
    };
    state.startX = clamp(state.startX, 0, canvasWidth);
    state.startY = clamp(state.startY, 0, canvasHeight);
    state.currentX = state.startX;
    state.currentY = state.startY;

    const handleMove = (moveEvent) => {
      const currentX = clamp((moveEvent.clientX - rect.left) / scaleX, 0, canvasWidth);
      const currentY = clamp((moveEvent.clientY - rect.top) / scaleY, 0, canvasHeight);
      if (
        Math.abs(currentX - state.startX) > 2 ||
        Math.abs(currentY - state.startY) > 2
      ) {
        state.moved = true;
      }
      state.currentX = currentX;
      state.currentY = currentY;
      setMarquee({
        left: Math.min(state.startX, currentX),
        top: Math.min(state.startY, currentY),
        width: Math.abs(currentX - state.startX),
        height: Math.abs(currentY - state.startY),
      });
    };

    const cleanup = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleCancel);
      marqueeCleanupRef.current = null;
    };

    const handleUp = () => {
      cleanup();
      setMarquee(null);
      if (!state.moved) return;
      const box = {
        x: Math.min(state.startX, state.currentX),
        y: Math.min(state.startY, state.currentY),
        width: Math.abs(state.currentX - state.startX),
        height: Math.abs(state.currentY - state.startY),
      };
      const ids = components
        .filter((component) => !component.props?.__hidden && intersects(box, component))
        .map((component) => component.id);
      onSelectMany?.(ids, state.additive);
    };

    const handleCancel = () => {
      cleanup();
      setMarquee(null);
    };

    marqueeCleanupRef.current = cleanup;
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleCancel);
  };

  return (
    <main
      ref={workspaceRef}
      className={`workspace${preview ? ' is-preview' : ''}`}
    >
      <div className="canvas-column">
        {!preview && (
        <form className="canvas-size-bar" onSubmit={handleSubmit} noValidate>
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
            <div className="zoom-controls" role="group" aria-label="Canvas zoom">
              <button
                type="button"
                className="zoom-btn"
                aria-label="Zoom out"
                title="Zoom out (Ctrl+-)"
                onClick={() => handleZoomBy(-0.1)}
                disabled={safeZoom <= MIN_ZOOM}
              >
                −
              </button>
              <button
                type="button"
                className="zoom-value"
                title="Reset zoom to 100% (Ctrl+0)"
                aria-label="Reset zoom"
                onClick={() => changeZoom(1)}
              >
                {Math.round(safeZoom * 100)}%
              </button>
              <button
                type="button"
                className="zoom-btn"
                aria-label="Zoom in"
                title="Zoom in (Ctrl+=)"
                onClick={() => handleZoomBy(0.1)}
                disabled={safeZoom >= MAX_ZOOM}
              >
                +
              </button>
              <button
                type="button"
                className="zoom-btn zoom-fit"
                aria-label="Fit to screen"
                title="Fit canvas to screen"
                onClick={handleFitToScreen}
              >
                Fit
              </button>
            </div>
          </div>
          <div
            className="canvas-zoom-shell"
            style={{
              width: Math.max(1, Math.round(canvasWidth * safeZoom)),
              height: Math.max(1, Math.round(canvasHeight * safeZoom)),
            }}
          >
            <div
              ref={setNodeRef}
              className={`canvas-stage${isOver && !preview ? ' is-drop-target' : ''}${isEmpty ? ' is-empty' : ''}${snapToGrid && !preview ? ' is-grid' : ''}${preview ? ' is-preview' : ''}`}
              style={{
                width: canvasWidth,
                height: canvasHeight,
                transform: `scale(${safeZoom})`,
              }}
              onPointerDown={handleStagePointerDown}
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
                ? components
                    .filter((component) => !component.props?.__hidden)
                    .map((component) => (
                      <div
                        key={component.id}
                        className="canvas-preview-item"
                        aria-hidden="true"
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
                : components
                    .filter((component) => !component.props?.__hidden)
                    .map((component) => (
                      <CanvasItem
                        key={component.id}
                        component={component}
                        selected={activeSelection.includes(component.id)}
                        primary={component.id === primaryId}
                        locked={Boolean(component.props?.__locked)}
                        onSelect={onSelect}
                        onResize={onResize}
                        canvasWidth={canvasWidth}
                        canvasHeight={canvasHeight}
                        gridSize={snapToGrid ? SNAP_GRID : 1}
                        zoom={safeZoom}
                      />
                    ))}
              {marquee && (
                <div
                  className="canvas-marquee"
                  style={{
                    left: marquee.left,
                    top: marquee.top,
                    width: marquee.width,
                    height: marquee.height,
                  }}
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
