import { useDroppable } from '@dnd-kit/core';
import { CANVAS_HEIGHT, CANVAS_WIDTH } from '../lib/constants';
import { CanvasItem } from './CanvasItem';

export function Canvas({ components, selectedId, onSelect, onResize }) {
  const { setNodeRef, isOver } = useDroppable({ id: 'canvas' });
  const isEmpty = components.length === 0;

  return (
    <main className="workspace">
      <div className="canvas-frame">
        <div className="canvas-frame-bar">
          <span className="canvas-device-dot" />
          <span className="canvas-frame-title">Design Canvas</span>
          <span className="canvas-dimensions">
            {CANVAS_WIDTH} × {CANVAS_HEIGHT}
          </span>
        </div>
        <div
          ref={setNodeRef}
          className={`canvas-stage${isOver ? ' is-drop-target' : ''}${isEmpty ? ' is-empty' : ''}`}
          style={{ width: CANVAS_WIDTH, height: CANVAS_HEIGHT }}
          onPointerDown={(event) => {
            if (event.target === event.currentTarget) onSelect(null);
          }}
        >
          {isEmpty && (
            <div className="canvas-empty">
              <span className="canvas-empty-badge">Empty canvas</span>
              <p>Drag a widget from the toolbox and drop it anywhere on the canvas.</p>
              <span className="canvas-empty-hint">Tip: press + on a widget tile to add it.</span>
            </div>
          )}
          {components.map((component) => (
            <CanvasItem
              key={component.id}
              component={component}
              selected={component.id === selectedId}
              onSelect={onSelect}
              onResize={onResize}
            />
          ))}
        </div>
      </div>
    </main>
  );
}
