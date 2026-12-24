import { useRef, useState } from 'react';
import {
  DEFAULT_CANVAS_HEIGHT,
  DEFAULT_CANVAS_WIDTH,
  MIN_SIZE,
} from '../lib/constants';
import { ICON_NAMES } from '../lib/icons';
import { formatDisplayNumber, toColorInput } from '../lib/utils';

const ICON_OPTIONS = ICON_NAMES.map((name) => ({
  value: name,
  label: name.replace(/_/g, ' '),
}));

const FIT_OPTIONS = [
  { value: 'cover', label: 'Cover' },
  { value: 'contain', label: 'Contain' },
];

const textField = (key, label, placeholder) => ({ key, label, kind: 'text', placeholder });
const numberField = (key, label, options = {}) => ({ key, label, kind: 'number', ...options });
const colorField = (key, label) => ({ key, label, kind: 'color' });
const booleanField = (key, label) => ({ key, label, kind: 'boolean' });
const selectField = (key, label, options) => ({ key, label, kind: 'select', options });
const listField = (key, label, placeholder) => ({
  key,
  label,
  kind: 'list',
  placeholder,
  hint: 'Separate options with commas.',
});

const FIELD_SCHEMAS = {
  Button: {
    content: [[textField('label', 'Label', 'Button text')]],
    style: [
      [colorField('background', 'Background')],
      [colorField('color', 'Text color')],
      [
        numberField('fontSize', 'Font size', { min: 6, max: 200 }),
        numberField('borderRadius', 'Corner radius', { min: 0, max: 999 }),
      ],
    ],
  },
  TextField: {
    content: [[textField('placeholder', 'Placeholder', 'Hint text')]],
    style: [
      [colorField('background', 'Background')],
      [colorField('color', 'Text color')],
      [colorField('borderColor', 'Border color')],
      [
        numberField('fontSize', 'Font size', { min: 6, max: 200 }),
        numberField('borderRadius', 'Corner radius', { min: 0, max: 999 }),
      ],
    ],
  },
  Label: {
    content: [[textField('text', 'Text', 'Label text')]],
    style: [
      [colorField('color', 'Text color')],
      [numberField('fontSize', 'Font size', { min: 6, max: 200 })],
    ],
  },
  Rectangle: {
    content: [],
    contentNote: 'Rectangles have no text content. Adjust their fill and corner radius below.',
    style: [
      [colorField('background', 'Fill')],
      [numberField('borderRadius', 'Corner radius', { min: 0, max: 999 })],
    ],
  },
  Switch: {
    content: [[booleanField('value', 'On')]],
    style: [
      [colorField('activeColor', 'Active color')],
      [colorField('inactiveColor', 'Inactive color')],
      [colorField('thumbColor', 'Thumb color')],
    ],
  },
  Checkbox: {
    content: [
      [textField('label', 'Label', 'Checkbox label')],
      [booleanField('checked', 'Checked')],
    ],
    style: [
      [colorField('activeColor', 'Active color')],
      [colorField('color', 'Label color')],
      [numberField('fontSize', 'Font size', { min: 6, max: 200 })],
    ],
  },
  Slider: {
    content: [
      [numberField('value', 'Value')],
      [numberField('min', 'Minimum'), numberField('max', 'Maximum')],
    ],
    style: [
      [colorField('activeColor', 'Active color')],
      [colorField('inactiveColor', 'Track color')],
    ],
  },
  ProgressBar: {
    content: [[numberField('value', 'Value', { min: 0, max: 100 })]],
    style: [
      [colorField('color', 'Bar color')],
      [colorField('trackColor', 'Track color')],
      [numberField('borderRadius', 'Corner radius', { min: 0, max: 999 })],
    ],
  },
  Image: {
    content: [
      [textField('src', 'Source URL', 'https://example.com/image.jpg')],
      [selectField('fit', 'Fit', FIT_OPTIONS)],
    ],
    style: [[numberField('borderRadius', 'Corner radius', { min: 0, max: 999 })]],
  },
  Card: {
    content: [
      [textField('title', 'Title', 'Card title')],
      [textField('subtitle', 'Subtitle', 'Supporting text')],
    ],
    style: [
      [colorField('background', 'Background')],
      [colorField('color', 'Title color')],
      [colorField('subtitleColor', 'Subtitle color')],
      [
        numberField('fontSize', 'Font size', { min: 6, max: 200 }),
        numberField('borderRadius', 'Corner radius', { min: 0, max: 999 }),
      ],
      [numberField('elevation', 'Elevation', { min: 0, max: 24 })],
    ],
  },
  FloatingActionButton: {
    content: [[selectField('icon', 'Icon', ICON_OPTIONS)]],
    style: [
      [colorField('background', 'Background')],
      [colorField('color', 'Icon color')],
      [numberField('borderRadius', 'Corner radius', { min: 0, max: 999 })],
    ],
  },
  Avatar: {
    content: [[textField('initials', 'Initials', 'AB')]],
    style: [
      [colorField('background', 'Background')],
      [colorField('color', 'Text color')],
      [numberField('fontSize', 'Font size', { min: 6, max: 200 })],
    ],
  },
  Divider: {
    content: [],
    contentNote: 'Dividers have no text content. Adjust their color and thickness below.',
    style: [
      [colorField('color', 'Color')],
      [numberField('thickness', 'Thickness', { min: 1, max: 40 })],
    ],
  },
  Icon: {
    content: [[selectField('icon', 'Icon', ICON_OPTIONS)]],
    style: [
      [colorField('color', 'Color')],
      [numberField('size', 'Icon size', { min: 1, max: 400 })],
    ],
  },
  Dropdown: {
    content: [
      [listField('options', 'Options', 'Option 1, Option 2, Option 3')],
      [
        selectField('value', 'Selected', (props) =>
          normalizeOptions(props.options).map((option) => ({ value: option, label: option }))
        ),
      ],
    ],
    style: [
      [colorField('background', 'Background')],
      [colorField('color', 'Text color')],
      [colorField('borderColor', 'Border color')],
      [
        numberField('fontSize', 'Font size', { min: 6, max: 200 }),
        numberField('borderRadius', 'Corner radius', { min: 0, max: 999 }),
      ],
    ],
  },
  AppBar: {
    content: [[textField('title', 'Title', 'App title')]],
    style: [
      [colorField('background', 'Background')],
      [colorField('color', 'Title color')],
      [
        numberField('fontSize', 'Font size', { min: 6, max: 200 }),
        numberField('borderRadius', 'Corner radius', { min: 0, max: 999 }),
      ],
    ],
  },
  TextArea: {
    content: [[textField('placeholder', 'Placeholder', 'Write a message...')]],
    style: [
      [colorField('background', 'Background')],
      [colorField('color', 'Text color')],
      [colorField('borderColor', 'Border color')],
      [
        numberField('fontSize', 'Font size', { min: 6, max: 200 }),
        numberField('borderRadius', 'Corner radius', { min: 0, max: 999 }),
      ],
    ],
  },
  RadioButton: {
    content: [
      [textField('label', 'Label', 'Radio option')],
      [booleanField('checked', 'Checked')],
    ],
    style: [
      [colorField('activeColor', 'Active color')],
      [colorField('color', 'Label color')],
      [numberField('fontSize', 'Font size', { min: 6, max: 200 })],
    ],
  },
  SearchBar: {
    content: [[textField('placeholder', 'Placeholder', 'Search...')]],
    style: [
      [colorField('background', 'Background')],
      [colorField('color', 'Text color')],
      [colorField('borderColor', 'Border color')],
      [
        numberField('fontSize', 'Font size', { min: 6, max: 200 }),
        numberField('borderRadius', 'Corner radius', { min: 0, max: 999 }),
      ],
    ],
  },
  Badge: {
    content: [[textField('label', 'Label', 'New')]],
    style: [
      [colorField('background', 'Background')],
      [colorField('color', 'Text color')],
      [
        numberField('fontSize', 'Font size', { min: 6, max: 200 }),
        numberField('borderRadius', 'Corner radius', { min: 0, max: 999 }),
      ],
    ],
  },
  Link: {
    content: [
      [textField('text', 'Text', 'Learn more')],
      [booleanField('underline', 'Underline')],
    ],
    style: [
      [colorField('color', 'Text color')],
      [numberField('fontSize', 'Font size', { min: 6, max: 200 })],
    ],
  },
  Alert: {
    content: [[textField('message', 'Message', 'This is an alert message.')]],
    style: [
      [colorField('background', 'Background')],
      [colorField('color', 'Text color')],
      [colorField('accentColor', 'Accent color')],
      [
        numberField('fontSize', 'Font size', { min: 6, max: 200 }),
        numberField('borderRadius', 'Corner radius', { min: 0, max: 999 }),
      ],
    ],
  },
  Circle: {
    content: [],
    contentNote: 'Circles have no text content. Adjust their fill, border, and border width below.',
    style: [
      [colorField('background', 'Fill')],
      [colorField('borderColor', 'Border color')],
      [numberField('borderWidth', 'Border width', { min: 0, max: 100 })],
    ],
  },
};

function normalizeOptions(value) {
  const source = Array.isArray(value)
    ? value
    : String(value ?? '')
        .split(',')
        .map((item) => item.trim());
  const unique = [];
  for (const item of source) {
    const cleaned = String(item).trim();
    if (cleaned && !unique.includes(cleaned)) unique.push(cleaned);
  }
  return unique.length ? unique : ['Option 1', 'Option 2', 'Option 3'];
}

function Field({ label, hint, children }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

function TextInput({ value, onChange, placeholder }) {
  return (
    <input
      className="input"
      type="text"
      value={value ?? ''}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      spellCheck={false}
    />
  );
}

function NumberInput({ value, onChange, min, max }) {
  const [draft, setDraft] = useState(null);
  const dirtyRef = useRef(false);
  const display = draft !== null ? draft : String(formatDisplayNumber(value));

  const commit = () => {
    if (!dirtyRef.current) {
      setDraft(null);
      return;
    }
    dirtyRef.current = false;
    const parsed = Number(draft);
    const valid = draft !== '' && Number.isFinite(parsed);
    setDraft(null);
    if (valid) onChange(parsed);
  };

  return (
    <input
      className="input"
      type="number"
      value={display}
      min={min}
      max={max}
      onFocus={() => {
        if (draft === null) setDraft(String(formatDisplayNumber(value)));
      }}
      onChange={(event) => {
        dirtyRef.current = true;
        setDraft(event.target.value);
      }}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur();
      }}
    />
  );
}

function ColorInput({ value, onChange }) {
  return (
    <span className="color-input">
      <input
        type="color"
        value={toColorInput(value)}
        onChange={(event) => onChange(event.target.value)}
        aria-label="Color picker"
      />
      <input
        className="input"
        type="text"
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value)}
        spellCheck={false}
        aria-label="Hex color"
      />
    </span>
  );
}

function SelectInput({ value, onChange, options }) {
  const normalized = options.map((option) =>
    typeof option === 'string' ? { value: option, label: option } : option
  );
  const current = normalized.some((option) => option.value === value)
    ? value
    : normalized[0]?.value ?? '';

  return (
    <select
      className="input select-input"
      value={current}
      onChange={(event) => onChange(event.target.value)}
    >
      {normalized.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

function ListInput({ value, onChange, placeholder }) {
  const list = normalizeOptions(value);
  const [draft, setDraft] = useState(null);
  const display = draft !== null ? draft : list.join(', ');

  const commit = () => {
    if (draft === null) return;
    const parsed = draft
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    const unique = [...new Set(parsed)];
    setDraft(null);
    if (unique.length) onChange(unique);
  };

  return (
    <input
      className="input"
      type="text"
      value={display}
      placeholder={placeholder}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur();
      }}
      spellCheck={false}
    />
  );
}

function BooleanField({ label, value, onChange }) {
  return (
    <label className="field field-inline">
      <span className="field-label">{label}</span>
      <span className="boolean-control">
        <input
          className="checkbox-input"
          type="checkbox"
          checked={Boolean(value)}
          onChange={(event) => onChange(event.target.checked)}
        />
        <span className="boolean-state">{value ? 'On' : 'Off'}</span>
      </span>
    </label>
  );
}

function renderField(field, props, setProp) {
  const value = props[field.key];
  const change = setProp(field.key);
  let control;

  if (field.kind === 'color') {
    control = <ColorInput value={value} onChange={change} />;
  } else if (field.kind === 'number') {
    control = (
      <NumberInput value={value} min={field.min} max={field.max} onChange={change} />
    );
  } else if (field.kind === 'select') {
    const options = typeof field.options === 'function' ? field.options(props) : field.options;
    control = <SelectInput value={value} options={options} onChange={change} />;
  } else if (field.kind === 'list') {
    control = <ListInput value={value} placeholder={field.placeholder} onChange={change} />;
  } else {
    control = (
      <TextInput value={value} placeholder={field.placeholder} onChange={change} />
    );
  }

  return (
    <Field key={field.key} label={field.label} hint={field.hint}>
      {control}
    </Field>
  );
}

function renderRow(row, props, setProp) {
  if (row.length === 1 && row[0].kind === 'boolean') {
    const field = row[0];
    return (
      <BooleanField
        key={field.key}
        label={field.label}
        value={props[field.key]}
        onChange={setProp(field.key)}
      />
    );
  }

  const fields = row.map((field) => renderField(field, props, setProp));
  if (fields.length === 1) return fields[0];
  return (
    <div className="field-grid" key={row.map((field) => field.key).join('-')}>
      {fields}
    </div>
  );
}

function MultiSelectionPanel({
  selected,
  onAlign,
  onDistribute,
  onGroup,
  onUngroup,
  onDuplicate,
  onDelete,
}) {
  const canGroup = selected.length >= 2;
  const canUngroup = selected.some((component) => component.props?.__groupId);

  return (
    <div className="properties">
      <div className="panel-header">
        <p className="panel-kicker">Inspector</p>
        <div className="panel-heading">
          <h2 className="panel-title">Multi-selection</h2>
          <span className="type-badge">{selected.length} selected</span>
        </div>
      </div>

      <section className="prop-group">
        <h4>Align selection</h4>
        <div className="align-grid" role="group" aria-label="Align selection">
          <button type="button" className="btn btn-ghost btn-small" title="Align left" aria-label="Align left" onClick={() => onAlign('left')}>⇤</button>
          <button type="button" className="btn btn-ghost btn-small" title="Align horizontal center" aria-label="Align horizontal center" onClick={() => onAlign('center')}>↔</button>
          <button type="button" className="btn btn-ghost btn-small" title="Align right" aria-label="Align right" onClick={() => onAlign('right')}>⇥</button>
          <button type="button" className="btn btn-ghost btn-small" title="Align top" aria-label="Align top" onClick={() => onAlign('top')}>⇧</button>
          <button type="button" className="btn btn-ghost btn-small" title="Align vertical center" aria-label="Align vertical center" onClick={() => onAlign('middle')}>↕</button>
          <button type="button" className="btn btn-ghost btn-small" title="Align bottom" aria-label="Align bottom" onClick={() => onAlign('bottom')}>⇩</button>
        </div>
        <div className="panel-actions">
          <button type="button" className="btn btn-ghost btn-small" onClick={() => onDistribute('horizontal')}>
            Distribute horizontal
          </button>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => onDistribute('vertical')}>
            Distribute vertical
          </button>
        </div>
      </section>

      <section className="prop-group">
        <h4>Group</h4>
        <div className="panel-actions">
          <button type="button" className="btn btn-ghost" onClick={onGroup} disabled={!canGroup}>
            Group selection
          </button>
          <button type="button" className="btn btn-ghost" onClick={onUngroup} disabled={!canUngroup}>
            Ungroup
          </button>
        </div>
      </section>

      <section className="prop-group">
        <h4>Arrange</h4>
        <div className="panel-actions">
          <button type="button" className="btn btn-ghost" onClick={onDuplicate}>
            Duplicate selection
          </button>
          <button type="button" className="btn btn-danger" onClick={onDelete}>
            Delete selection
          </button>
        </div>
      </section>
    </div>
  );
}

export function PropertiesPanel({
  component,
  selectedComponents = null,
  onChangeProps,
  onChangeGeometry,
  onDuplicate,
  onDelete,
  onBringForward,
  onSendBackward,
  onAlign,
  onDistribute,
  onGroup,
  onUngroup,
  onDuplicateSelection,
  onDeleteSelection,
  canvasWidth = DEFAULT_CANVAS_WIDTH,
  canvasHeight = DEFAULT_CANVAS_HEIGHT,
}) {
  const multi = Array.isArray(selectedComponents) ? selectedComponents : [];
  if (multi.length > 1) {
    return (
      <MultiSelectionPanel
        selected={multi}
        onAlign={onAlign}
        onDistribute={onDistribute}
        onGroup={onGroup}
        onUngroup={onUngroup}
        onDuplicate={onDuplicateSelection}
        onDelete={onDeleteSelection}
      />
    );
  }
  if (!component) {
    return (
      <div className="properties">
        <div className="panel-header">
          <p className="panel-kicker">Inspector</p>
          <h2 className="panel-title">Properties</h2>
        </div>
        <div className="properties-empty">
          <div className="empty-icon" aria-hidden="true">
            ◇
          </div>
          <h3>Nothing selected</h3>
          <p>Select a widget on the canvas to edit its content, style, and position.</p>
          <ul className="shortcut-list">
            <li>
              <kbd>Drag</kbd> move a widget
            </li>
            <li>
              <kbd>Del</kbd> remove selection
            </li>
            <li>
              <kbd>Ctrl</kbd> + <kbd>D</kbd> duplicate
            </li>
            <li>
              <kbd>Ctrl</kbd> + <kbd>Z</kbd> undo
            </li>
            <li>
              <kbd>Arrows</kbd> nudge (Shift = 10px)
            </li>
            <li>
              <kbd>Shift</kbd> + click to multi-select, drag to marquee
            </li>
            <li>
              <kbd>Ctrl</kbd> + <kbd>G</kbd> group, add <kbd>Shift</kbd> to ungroup
            </li>
          </ul>
        </div>
      </div>
    );
  }

  const { props } = component;
  const schema = FIELD_SCHEMAS[component.type] ?? { content: [], style: [] };
  const setProp = (key) => (value) => onChangeProps(component.id, { [key]: value });
  const setGeometry = (key) => (value) => onChangeGeometry(component.id, { [key]: value });

  return (
    <div className="properties">
      <div className="panel-header">
        <p className="panel-kicker">Inspector</p>
        <div className="panel-heading">
          <h2 className="panel-title">Properties</h2>
          <span className="type-badge">{component.type}</span>
        </div>
      </div>

      <section className="prop-group">
        <h4>Content</h4>
        {schema.content.length > 0 ? (
          schema.content.map((row) => renderRow(row, props, setProp))
        ) : (
          <p className="prop-note">{schema.contentNote ?? 'This widget has no text content.'}</p>
        )}
      </section>

      <section className="prop-group">
        <h4>Style</h4>
        {schema.style.length > 0 ? (
          schema.style.map((row) => renderRow(row, props, setProp))
        ) : (
          <p className="prop-note">This widget has no editable style properties.</p>
        )}
      </section>

      <section className="prop-group">
        <h4>Layout</h4>
        <div className="field-grid">
          <Field label="X">
            <NumberInput
              value={component.x}
              min={0}
              max={Math.max(0, canvasWidth - component.width)}
              onChange={setGeometry('x')}
            />
          </Field>
          <Field label="Y">
            <NumberInput
              value={component.y}
              min={0}
              max={Math.max(0, canvasHeight - component.height)}
              onChange={setGeometry('y')}
            />
          </Field>
          <Field label="Width">
            <NumberInput
              value={component.width}
              min={MIN_SIZE}
              max={Math.max(MIN_SIZE, canvasWidth - component.x)}
              onChange={setGeometry('width')}
            />
          </Field>
          <Field label="Height">
            <NumberInput
              value={component.height}
              min={MIN_SIZE}
              max={Math.max(MIN_SIZE, canvasHeight - component.y)}
              onChange={setGeometry('height')}
            />
          </Field>
        </div>
        <div className="align-grid" role="group" aria-label="Align to canvas">
          <button
            type="button"
            className="btn btn-ghost btn-small"
            title="Align left"
            aria-label="Align left"
            onClick={() => onChangeGeometry(component.id, { x: 0 })}
          >
            ⇤
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-small"
            title="Align horizontal center"
            aria-label="Align horizontal center"
            onClick={() =>
              onChangeGeometry(component.id, {
                x: Math.round((canvasWidth - component.width) / 2),
              })
            }
          >
            ↔
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-small"
            title="Align right"
            aria-label="Align right"
            onClick={() =>
              onChangeGeometry(component.id, { x: canvasWidth - component.width })
            }
          >
            ⇥
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-small"
            title="Align top"
            aria-label="Align top"
            onClick={() => onChangeGeometry(component.id, { y: 0 })}
          >
            ⇧
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-small"
            title="Align vertical center"
            aria-label="Align vertical center"
            onClick={() =>
              onChangeGeometry(component.id, {
                y: Math.round((canvasHeight - component.height) / 2),
              })
            }
          >
            ↕
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-small"
            title="Align bottom"
            aria-label="Align bottom"
            onClick={() =>
              onChangeGeometry(component.id, { y: canvasHeight - component.height })
            }
          >
            ⇩
          </button>
        </div>
      </section>

      <section className="prop-group">
        <h4>Arrange</h4>
        <div className="panel-actions">
          <button type="button" className="btn btn-ghost" onClick={() => onDuplicate(component.id)}>
            Duplicate
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => onBringForward(component.id)}>
            Bring forward
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => onSendBackward(component.id)}>
            Send backward
          </button>
          <button type="button" className="btn btn-danger" onClick={() => onDelete(component.id)}>
            Delete widget
          </button>
        </div>
      </section>
    </div>
  );
}
