function summarize(component) {
  const props = component.props ?? {};
  const candidate =
    props.label ??
    props.text ??
    props.title ??
    props.placeholder ??
    props.message ??
    props.initials ??
    component.id;
  return String(candidate);
}

export function LayersPanel({
  components,
  selectedId,
  onSelect,
  onBringForward,
  onSendBackward,
  onDelete,
}) {
  const layers = [...components].reverse();

  return (
    <div className="layers">
      <div className="panel-header">
        <p className="panel-kicker">Structure</p>
        <h2 className="panel-title">Layers</h2>
        <p className="panel-subtitle">
          Topmost widgets appear first. Click a layer to select it, or reorder it.
        </p>
      </div>
      {layers.length === 0 ? (
        <p className="layers-empty">No layers yet. Add widgets from the Widgets tab.</p>
      ) : (
        <ul className="layer-list">
          {layers.map((component, reversedIndex) => {
            const originalIndex = components.length - 1 - reversedIndex;
            const selected = component.id === selectedId;
            return (
              <li
                key={component.id}
                className={`layer-row${selected ? ' is-selected' : ''}`}
              >
                <button
                  type="button"
                  className="layer-main"
                  onClick={() => onSelect(component.id)}
                  aria-pressed={selected}
                  aria-label={`Select ${component.type} layer`}
                >
                  <span className="layer-type">{component.type}</span>
                  <span className="layer-summary">{summarize(component)}</span>
                </button>
                <div className="layer-actions">
                  <button
                    type="button"
                    className="layer-action"
                    title="Bring forward"
                    aria-label={`Move ${component.type} forward`}
                    disabled={originalIndex >= components.length - 1}
                    onClick={() => onBringForward(component.id)}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="layer-action"
                    title="Send backward"
                    aria-label={`Move ${component.type} backward`}
                    disabled={originalIndex <= 0}
                    onClick={() => onSendBackward(component.id)}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="layer-action layer-action-danger"
                    title="Delete"
                    aria-label={`Delete ${component.type}`}
                    onClick={() => onDelete(component.id)}
                  >
                    ×
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
