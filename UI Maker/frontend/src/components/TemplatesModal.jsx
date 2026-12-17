import { useCallback, useEffect, useState } from 'react';
import { describeApiError, getTemplate, getTemplates } from '../lib/api';

export function TemplatesModal({ open, onClose, onApply }) {
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getTemplates();
      setTemplates(Array.isArray(data?.templates) ? data.templates : []);
    } catch (err) {
      setError(`Could not load templates: ${describeApiError(err)}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    load();
  }, [load, open]);

  useEffect(() => {
    if (!open) {
      setBusyId(null);
      setError('');
    }
  }, [open]);

  if (!open) return null;

  const handleApply = async (templateId) => {
    if (busyId) return;
    setBusyId(templateId);
    setError('');
    try {
      const template = await getTemplate(templateId);
      await onApply(template);
      onClose();
    } catch (err) {
      setError(`Could not apply template: ${describeApiError(err)}`);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="templates-title"
      >
        <header className="modal-header">
          <div>
            <p className="panel-kicker">Starter library</p>
            <h2 id="templates-title" className="modal-title">
              Templates
            </h2>
            <p className="modal-subtitle">
              Replace the canvas with a ready-made screen. Templates work with every code
              target and can be edited freely afterwards.
            </p>
          </div>
          <button
            type="button"
            className="icon-btn modal-close"
            onClick={onClose}
            aria-label="Close templates"
          >
            ×
          </button>
        </header>

        {error && (
          <div className="error-box" role="alert">
            {error}
          </div>
        )}

        {loading ? (
          <div className="modal-empty">Loading templates…</div>
        ) : (
          <div className="template-grid">
            {templates.map((template) => (
              <article className="template-card" key={template.id}>
                <div className="template-card-top">
                  <span className="template-category">{template.category}</span>
                  <span className="template-size">
                    {template.canvas_width} × {template.canvas_height}
                  </span>
                </div>
                <h3>{template.name}</h3>
                <p>{template.description}</p>
                <div className="template-card-footer">
                  <span className="template-meta">
                    {template.component_count} widgets
                  </span>
                  <button
                    type="button"
                    className="btn btn-primary btn-small"
                    onClick={() => handleApply(template.id)}
                    disabled={Boolean(busyId)}
                    aria-label={`Use ${template.name} template`}
                  >
                    {busyId === template.id ? 'Applying…' : 'Use template'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        {!loading && !error && !templates.length && (
          <div className="modal-empty">
            No templates yet.{' '}
            <button type="button" className="btn btn-ghost btn-small" onClick={load}>
              Retry
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
