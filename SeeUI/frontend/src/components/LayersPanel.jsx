import { useState } from 'react';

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

function buildLayers(components) {
  const layers = [];
  const seenGroups = new Set();
  for (let index = components.length - 1; index >= 0; index -= 1) {
    const component = components[index];
    const groupId = component.props?.__groupId;
    if (groupId) {
      if (seenGroups.has(groupId)) continue;
      seenGroups.add(groupId);
      const members = components
        .map((item, itemIndex) => ({ component: item, index: itemIndex }))
        .filter((item) => item.component.props?.__groupId === groupId)
        .reverse();
      if (members.length > 1) {
        layers.push({ kind: 'group', id: groupId, members });
        continue;
      }
    }
    layers.push({ kind: 'component', component, index });
  }
  return layers;
}

export function LayersPanel({
  components,
  selectedId = null,
  selectedIds = null,
  onSelect,
  onSelectMany,
  onBringForward,
  onSendBackward,
  onDelete,
  onToggleLock,
  onToggleHidden,
}) {
  const [collapsedGroups, setCollapsedGroups] = useState(() => new Set());
  const activeSelection = selectedIds ?? (selectedId ? [selectedId] : []);
  const layers = buildLayers(components);

  const toggleGroup = (groupId) => {
    setCollapsedGroups((current) => {
      const next = new Set(current);
      if (next.has(groupId)) next.delete(groupId);
      else next.add(groupId);
      return next;
    });
  };

  const renderRow = (component, originalIndex, nested = false) => {
    const selected = activeSelection.includes(component.id);
    const locked = Boolean(component.props?.__locked);
    const hidden = Boolean(component.props?.__hidden);
    return (
      <li
        key={component.id}
        className={`layer-row${selected ? ' is-selected' : ''}${nested ? ' is-nested' : ''}${hidden ? ' is-hidden' : ''}`}
      >
        <button
          type="button"
          className="layer-main"
          onClick={(event) => onSelect(component.id, event)}
          aria-pressed={selected}
          aria-label={`Select ${component.type} layer`}
        >
          <span className="layer-type">{component.type}</span>
          <span className="layer-summary">{summarize(component)}</span>
        </button>
        <div className="layer-actions">
          {onToggleLock && (
            <button
              type="button"
              className={`layer-action${locked ? ' is-active' : ''}`}
              title={locked ? 'Unlock' : 'Lock'}
              aria-label={`${locked ? 'Unlock' : 'Lock'} ${component.type}`}
              onClick={() => onToggleLock(component.id)}
            >
              {locked ? '🔒' : '🔓'}
            </button>
          )}
          {onToggleHidden && (
            <button
              type="button"
              className={`layer-action${hidden ? ' is-active' : ''}`}
              title={hidden ? 'Show' : 'Hide'}
              aria-label={`${hidden ? 'Show' : 'Hide'} ${component.type}`}
              onClick={() => onToggleHidden(component.id)}
            >
              {hidden ? '○' : '●'}
            </button>
          )}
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
  };

  return (
    <div className="layers">
      <div className="panel-header">
        <p className="panel-kicker">Structure</p>
        <h2 className="panel-title">Layers</h2>
        <p className="panel-subtitle">
          Topmost widgets appear first. Shift-click for multi-select, or reorder and group layers.
        </p>
      </div>
      {layers.length === 0 ? (
        <p className="layers-empty">No layers yet. Add widgets from the Widgets tab.</p>
      ) : (
        <ul className="layer-list">
          {layers.map((entry) => {
            if (entry.kind !== 'group') {
              return renderRow(entry.component, entry.index);
            }
            const collapsed = collapsedGroups.has(entry.id);
            const groupSelected = entry.members.every((item) =>
              activeSelection.includes(item.component.id)
            );
            const memberIds = entry.members.map((item) => item.component.id);
            return (
              <li key={`group-${entry.id}`} className="layer-group">
                <div className={`layer-group-header${groupSelected ? ' is-selected' : ''}`}>
                  <button
                    type="button"
                    className="layer-group-toggle"
                    aria-label={`${collapsed ? 'Expand' : 'Collapse'} group`}
                    aria-expanded={!collapsed}
                    onClick={() => toggleGroup(entry.id)}
                  >
                    {collapsed ? '▸' : '▾'}
                  </button>
                  <button
                    type="button"
                    className="layer-group-main"
                    onClick={(event) =>
                      onSelectMany
                        ? onSelectMany(memberIds, event?.shiftKey || event?.metaKey)
                        : onSelect(memberIds[0], event)
                    }
                    aria-pressed={groupSelected}
                  >
                    <span className="layer-type">Group</span>
                    <span className="layer-summary">{entry.members.length} layers</span>
                  </button>
                </div>
                {!collapsed && (
                  <ul className="layer-group-children">
                    {entry.members.map((item) =>
                      renderRow(item.component, item.index, true)
                    )}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
