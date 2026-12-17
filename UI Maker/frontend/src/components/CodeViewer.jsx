import { useEffect, useState } from 'react';
import { TARGETS } from '../lib/constants';
import { downloadText } from '../lib/download';

export function CodeViewer({
  target,
  files,
  activeFile,
  onActiveFile,
  onGenerate,
  isGenerating,
  error,
  isStale,
  onDownloadArchive,
  isArchiving = false,
}) {
  const [copied, setCopied] = useState(false);
  const filenames = Object.keys(files || {});
  const currentFile = activeFile && files?.[activeFile] ? activeFile : filenames[0] ?? null;
  const code = currentFile ? files[currentFile] : '';
  const targetMeta = TARGETS.find((item) => item.id === target) ?? TARGETS[0];
  const lineCount = code ? code.split('\n').length : 0;

  useEffect(() => {
    setCopied(false);
  }, [currentFile, code]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="code-viewer">
      {isStale && (
        <div className="stale-bar">
          <span>Design changed since this code was generated.</span>
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={onGenerate}
            disabled={isGenerating}
          >
            {isGenerating ? 'Generating…' : 'Regenerate'}
          </button>
        </div>
      )}

      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}

      {!filenames.length ? (
        <div className="code-empty">
          <div className="empty-icon" aria-hidden="true">
            {'</>'}
          </div>
          <h3>No code yet</h3>
          <p>
            Generate a <strong>{targetMeta.label}</strong> ({targetMeta.language}) project from your
            current design. Output file: <code>{targetMeta.file}</code>
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={onGenerate}
            disabled={isGenerating}
          >
            {isGenerating ? 'Generating…' : `Generate ${targetMeta.label}`}
          </button>
        </div>
      ) : (
        <>
          <div className="code-tabs" role="tablist" aria-label="Generated files">
            {filenames.map((name) => (
              <button
                key={name}
                type="button"
                role="tab"
                aria-selected={name === currentFile}
                className={`file-tab${name === currentFile ? ' is-active' : ''}`}
                onClick={() => onActiveFile(name)}
              >
                {name}
              </button>
            ))}
          </div>
          <div className="code-toolbar">
            <span className="code-meta">
              {targetMeta.label} · {targetMeta.language} · {lineCount} lines
            </span>
            <div className="code-actions">
              <button
                type="button"
                className="btn btn-ghost btn-small"
                onClick={onDownloadArchive}
                disabled={!onDownloadArchive || isArchiving}
                title="Download a runnable project ZIP with scaffold files"
              >
                {isArchiving ? 'Zipping…' : 'Project .zip'}
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-small"
                onClick={handleCopy}
                disabled={!code}
              >
                {copied ? 'Copied!' : 'Copy'}
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-small"
                onClick={() => downloadText(currentFile, code)}
                disabled={!code}
              >
                Download
              </button>
            </div>
          </div>
          <pre className="code-block">
            <code>{code}</code>
          </pre>
        </>
      )}
    </div>
  );
}
