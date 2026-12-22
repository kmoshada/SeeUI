import { useDraggable } from '@dnd-kit/core';
import { COMPONENT_DEFAULTS, COMPONENT_TYPES } from '../lib/constants';
import { WidgetRenderer } from './WidgetRenderer';

const PREVIEW_SIZES = {
  Button: { width: 64, height: 22 },
  TextField: { width: 68, height: 22 },
  Label: { width: 60, height: 18 },
  Rectangle: { width: 26, height: 26 },
  Switch: { width: 40, height: 24 },
  Checkbox: { width: 64, height: 20 },
  Slider: { width: 66, height: 20 },
  ProgressBar: { width: 64, height: 12 },
  Image: { width: 50, height: 35 },
  Card: { width: 74, height: 40 },
  FloatingActionButton: { width: 30, height: 30 },
  Avatar: { width: 32, height: 32 },
  Divider: { width: 64, height: 16 },
  Icon: { width: 28, height: 28 },
  Dropdown: { width: 64, height: 22 },
  AppBar: { width: 74, height: 24 },
  TextArea: { width: 62, height: 38 },
  RadioButton: { width: 64, height: 20 },
  SearchBar: { width: 68, height: 22 },
  Badge: { width: 34, height: 16 },
  Link: { width: 58, height: 18 },
  Alert: { width: 72, height: 30 },
  Circle: { width: 28, height: 28 },
};

const PREVIEW_PROPS = {
  Button: { fontSize: 11 },
  TextField: { placeholder: 'Email', fontSize: 10 },
  Label: { fontSize: 12 },
  Rectangle: { borderRadius: 7 },
  Switch: { value: true },
  Checkbox: { label: 'Check', fontSize: 11 },
  Slider: { value: 60 },
  ProgressBar: { value: 65, borderRadius: 4 },
  Image: { borderRadius: 6 },
  Card: {
    title: 'Card',
    subtitle: 'Supporting text',
    fontSize: 10,
    borderRadius: 8,
    elevation: 2,
    padding: 6,
    gap: 2,
    subtitleLines: 1,
    lineHeight: 1.2,
  },
  FloatingActionButton: { borderRadius: 9 },
  Avatar: { initials: 'AB', fontSize: 13 },
  Divider: { thickness: 2 },
  Icon: { icon: 'star', size: 18 },
  Dropdown: { options: ['One', 'Two'], value: 'One', fontSize: 10, borderRadius: 6 },
  AppBar: { title: 'Header', fontSize: 12, borderRadius: 7 },
  TextArea: { placeholder: 'Message...', fontSize: 9, borderRadius: 6, padding: 6 },
  RadioButton: { label: 'Option', fontSize: 11 },
  SearchBar: { placeholder: 'Search', fontSize: 10, borderRadius: 999 },
  Badge: { label: 'New', fontSize: 9 },
  Link: { text: 'Link', fontSize: 11 },
  Alert: { message: 'Alert', fontSize: 9, borderRadius: 6 },
  Circle: { borderWidth: 0 },
};

function ToolboxItem({ type, onAdd }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `toolbox-${type}`,
    data: { source: 'toolbox', type },
  });
  const preview = PREVIEW_SIZES[type] ?? { width: 60, height: 30 };

  return (
    <div
      ref={setNodeRef}
      className={`toolbox-card${isDragging ? ' is-dragging' : ''}`}
      title={`Drag ${type} to the canvas`}
      {...listeners}
      {...attributes}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onAdd(type);
        }
      }}
    >
      <span
        className="toolbox-preview"
        aria-hidden="true"
        style={{ width: preview.width, height: preview.height }}
      >
        <WidgetRenderer
          type={type}
          props={{ ...COMPONENT_DEFAULTS[type].props, ...PREVIEW_PROPS[type] }}
        />
      </span>
      <span className="toolbox-name">{type}</span>
      <button
        type="button"
        className="toolbox-add"
        aria-label={`Add ${type}`}
        title={`Add ${type}`}
        onPointerDown={(event) => event.stopPropagation()}
        onClick={() => onAdd(type)}
      >
        +
      </button>
    </div>
  );
}

export function Toolbox({ onAdd }) {
  return (
    <div className="toolbox">
      <div className="panel-header">
        <p className="panel-kicker">Library</p>
        <h2 className="panel-title">Widgets</h2>
        <p className="panel-subtitle">Drag a widget onto the canvas, or press + to add it.</p>
      </div>
      <div className="toolbox-grid">
        {COMPONENT_TYPES.map((type) => (
          <ToolboxItem key={type} type={type} onAdd={onAdd} />
        ))}
      </div>
      <p className="toolbox-tip">
        Drop widgets anywhere on the canvas. Click a widget to select it, then drag to move or use
        the corner handle to resize.
      </p>
    </div>
  );
}
