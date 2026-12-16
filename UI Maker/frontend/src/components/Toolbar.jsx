import { TARGETS } from '../lib/constants';

export function Toolbar({
  target,
  onTargetChange,
  onGenerate,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  isGenerating,
  componentCount,
  onClear,
}) {
  const targetMeta = TARGETS.find((item) => item.id === target) ?? TARGETS[0];

  return (
    <header className="toolbar">
      <div className="brand">
        <div className="brand-mark" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <div>
          <h1>UI Maker</h1>
          <p>Visual builder → code</p>
        </div>
      </div>

      <div className="target-picker" role="group" aria-label="Code generation target">
        <span className="target-label">Target</span>
        {TARGETS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`target-pill${item.id === target ? ' is-active' : ''}`}
            onClick={() => onTargetChange(item.id)}
            title={item.description}
            aria-pressed={item.id === target}
          >
            <span className="target-dot" style={{ background: item.color }} />
            {item.label}
            <span className="target-lang">{item.language}</span>
          </button>
        ))}
      </div>

      <div className="toolbar-actions">
        <div className="history-group">
          <button
            type="button"
            className="icon-btn"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo (Ctrl+Z)"
            aria-label="Undo"
          >
            ↶
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo (Ctrl+Shift+Z)"
            aria-label="Redo"
          >
            ↷
          </button>
        </div>
        {componentCount > 0 && (
          <button type="button" className="btn btn-ghost" onClick={onClear} title="Remove all widgets">
            Clear
          </button>
        )}
        <button type="button" className="btn btn-primary" onClick={onGenerate} disabled={isGenerating}>
          {isGenerating ? 'Generating…' : `Generate ${targetMeta.label}`}
          <span className="btn-arrow" aria-hidden="true">
            →
          </span>
        </button>
      </div>
    </header>
  );
}
