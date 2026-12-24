import { useEffect, useRef, useState } from 'react';
import { useDraggable } from '@dnd-kit/core';
import {
  DEFAULT_CANVAS_HEIGHT,
  DEFAULT_CANVAS_WIDTH,
  MIN_SIZE,
} from '../lib/constants';
import { clamp } from '../lib/utils';
import { WidgetRenderer } from './WidgetRenderer';

export function CanvasItem({
  component,
  selected,
  primary = false,
  locked = false,
  onSelect,
  onResize,
  canvasWidth = DEFAULT_CANVAS_WIDTH,
  canvasHeight = DEFAULT_CANVAS_HEIGHT,
  gridSize = 1,
  zoom = 1,
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: component.id,
    data: { source: 'canvas' },
    disabled: locked,
  });
  const [draft, setDraft] = useState(null);
  const cleanupRef = useRef(null);

  useEffect(() => {
    return () => {
      if (cleanupRef.current) cleanupRef.current();
    };
  }, []);

  const width = draft ? draft.width : component.width;
  const height = draft ? draft.height : component.height;

  const handleResizeStart = (event) => {
    if (locked) return;
    event.stopPropagation();
    event.preventDefault();
    onSelect(component.id);

    const startX = event.clientX;
    const startY = event.clientY;
    const startWidth = component.width;
    const startHeight = component.height;
    const maxWidth = Math.max(MIN_SIZE, canvasWidth - component.x);
    const maxHeight = Math.max(MIN_SIZE, canvasHeight - component.y);

    const safeZoom = zoom > 0 ? zoom : 1;
    const compute = (pointerEvent) => {
      let width = clamp(
        startWidth + (pointerEvent.clientX - startX) / safeZoom,
        MIN_SIZE,
        maxWidth
      );
      let height = clamp(
        startHeight + (pointerEvent.clientY - startY) / safeZoom,
        MIN_SIZE,
        maxHeight
      );
      if (gridSize > 1) {
        width = clamp(Math.round(width / gridSize) * gridSize, MIN_SIZE, maxWidth);
        height = clamp(Math.round(height / gridSize) * gridSize, MIN_SIZE, maxHeight);
      }
      return { width: Math.round(width), height: Math.round(height) };
    };

    const handleMove = (moveEvent) => setDraft(compute(moveEvent));

    const cleanup = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleCancel);
      cleanupRef.current = null;
    };

    const handleUp = (upEvent) => {
      cleanup();
      const next = compute(upEvent);
      setDraft(null);
      onResize(component.id, next.width, next.height);
    };

    const handleCancel = () => {
      cleanup();
      setDraft(null);
    };

    cleanupRef.current = cleanup;
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleCancel);
  };

  const safeZoom = zoom > 0 ? zoom : 1;
  const style = {
    left: component.x,
    top: component.y,
    width,
    height,
    zIndex: isDragging ? 200 : selected ? 100 : undefined,
    transform: transform
      ? `translate3d(${transform.x / safeZoom}px, ${transform.y / safeZoom}px, 0)`
      : undefined,
  };

  const { onPointerDown: dragPointerDown, ...otherListeners } = listeners ?? {};

  return (
    <div
      ref={setNodeRef}
      className={`canvas-item${selected ? ' is-selected' : ''}${primary ? ' is-primary' : ''}${isDragging ? ' is-dragging' : ''}${locked ? ' is-locked' : ''}`}
      style={style}
      data-component-type={component.type}
      {...otherListeners}
      {...attributes}
      onPointerDown={(event) => {
        if (!locked) dragPointerDown?.(event);
        onSelect(component.id, event);
      }}
    >
      <div className="canvas-item-surface" aria-hidden="true">
        <WidgetRenderer type={component.type} props={component.props} />
      </div>
      {primary && (
        <span
          className="canvas-item-tag"
          style={component.y < 24 ? { top: '100%', marginTop: 4 } : undefined}
        >
          {component.type}
          {locked ? ' · locked' : ''}
        </span>
      )}
      {primary && !locked && (
        <span
          className="resize-handle"
          title="Drag to resize"
          onPointerDown={handleResizeStart}
        />
      )}
    </div>
  );
}
