import { useEffect, useRef, useState } from 'react';
import {
  createProjectShare,
  deleteProject,
  describeApiError,
  listProjects,
  saveProject,
} from '../lib/api';
import {
  deleteStoredProject,
  exportDesignJson,
  mergeStoredProjects,
  parseDesignJson,
  readStoredProjects,
  saveStoredProject,
} from '../lib/projects';

function formatUpdated(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ProjectsModal({ open, onClose, design, onLoad, onSaved }) {
  const [projects, setProjects] = useState([]);
  const [name, setName] = useState('Untitled design');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [shareUrl, setShareUrl] = useState('');
  const [syncing, setSyncing] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    setProjects(readStoredProjects());
    setName(design?.name || 'Untitled design');
    setNotice('');
    setError('');
    setShareUrl('');
    listProjects()
      .then((serverProjects) => {
        if (cancelled) return;
        setProjects(mergeStoredProjects(serverProjects));
      })
      .catch(() => {
        // Offline/local mode: browser storage remains the source of truth.
      });
    return () => {
      cancelled = true;
    };
  }, [design?.name, open]);

  if (!open) return null;

  const refresh = () => setProjects(readStoredProjects());

  const handleSave = (event) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Enter a project name before saving.');
      return;
    }
    const saved = saveStoredProject({ ...design, name: trimmed });
    onSaved?.(saved);
    refresh();
    setError('');
    setNotice(`Saved “${trimmed}” in this browser.`);
    setSyncing(true);
    saveProject({
      id: saved.id,
      name: saved.name,
      target: saved.target,
      canvas_width: saved.canvasWidth,
      canvas_height: saved.canvasHeight,
      components: saved.components,
    })
      .then(() => {
        setNotice(`Saved “${trimmed}” locally and to the project server.`);
      })
      .catch(() => {
        setNotice(`Saved “${trimmed}” in this browser (server unavailable).`);
      })
      .finally(() => setSyncing(false));
  };

  const handleDelete = (id) => {
    deleteStoredProject(id);
    refresh();
    setShareUrl('');
    setNotice('Project deleted.');
    deleteProject(id).catch(() => {
      // Local delete already succeeded; server will reconcile on next sync.
    });
  };

  const handleShare = async (id) => {
    setError('');
    setShareUrl('');
    setNotice('Creating share link…');
    try {
      const share = await createProjectShare(id);
      setShareUrl(share.share_url);
      setNotice(`Share link ready: ${share.share_url}`);
    } catch (err) {
      setNotice('');
      setError(`Share failed: ${describeApiError(err)}`);
    }
  };

  const handleLoad = (project) => {
    onLoad(project);
    onClose();
  };

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleImportFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const imported = parseDesignJson(text);
      setError('');
      handleLoad(imported);
    } catch (err) {
      setError(`Import failed: ${err?.message || 'Invalid design file.'}`);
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
        aria-labelledby="projects-title"
      >
        <header className="modal-header">
          <div>
            <p className="panel-kicker">Design files</p>
            <h2 id="projects-title" className="modal-title">
              Projects
            </h2>
            <p className="modal-subtitle">
              Save designs locally and sync them to the project server when available, or export/import them as portable JSON files.
            </p>
          </div>
          <button
            type="button"
            className="icon-btn modal-close"
            onClick={onClose}
            aria-label="Close projects"
          >
            ×
          </button>
        </header>

        {error && (
          <div className="error-box" role="alert">
            {error}
          </div>
        )}

        <form className="project-save-row" onSubmit={handleSave}>
          <label className="field project-name-field">
            <span className="field-label">Save current design</span>
            <input
              className="input"
              aria-label="Project name"
              value={name}
              maxLength={120}
              onChange={(event) => setName(event.target.value)}
              placeholder="Untitled design"
            />
          </label>
          <button type="submit" className="btn btn-primary btn-small" disabled={syncing}>
            Save project
          </button>
        </form>

        <div className="project-transfer-row">
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={() => exportDesignJson({ ...design, name })}
          >
            Export JSON
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={handleImportClick}
          >
            Import JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="visually-hidden"
            aria-label="Import design JSON"
            onChange={handleImportFile}
          />
          {notice && <span className="project-notice">{notice}</span>}
          {shareUrl && (
            <a className="project-share-link" href={shareUrl} target="_blank" rel="noreferrer">
              Open share link
            </a>
          )}
        </div>

        {projects.length ? (
          <div className="project-list">
            {projects.map((project) => (
              <div className="project-row" key={project.id}>
                <div className="project-row-main">
                  <strong>{project.name}</strong>
                  <span className="project-row-meta">
                    {project.target} · {project.components.length} widgets
                    {project.updatedAt ? ` · ${formatUpdated(project.updatedAt)}` : ''}
                  </span>
                </div>
                <div className="project-row-actions">
                  <button
                    type="button"
                    className="btn btn-ghost btn-small"
                    onClick={() => handleLoad(project)}
                    aria-label={`Load ${project.name}`}
                  >
                    Load
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-small"
                    onClick={() => handleShare(project.id)}
                    aria-label={`Share ${project.name}`}
                    title="Create a read-only share link"
                  >
                    Share
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-small"
                    onClick={() => handleDelete(project.id)}
                    aria-label={`Delete ${project.name}`}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="modal-empty">No saved projects yet. Save your first design above.</div>
        )}
      </section>
    </div>
  );
}
