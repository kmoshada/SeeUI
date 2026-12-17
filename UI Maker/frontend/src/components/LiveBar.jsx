import { useEffect, useState } from 'react';

const CONNECTION_LABELS = {
  connecting: 'Connecting…',
  connected: 'Live',
  reconnecting: 'Reconnecting…',
  error: 'Disconnected',
};

const STATUS_LABELS = {
  draft: 'Draft',
  pending_review: 'Awaiting review',
  approved: 'Approved',
  rejected: 'Changes requested',
};

export function LiveBar({ session, connection, viewers, agentActive, error }) {
  const [copied, setCopied] = useState(false);
  const liveUrl =
    session?.live_url || (typeof window !== 'undefined' ? window.location.href : '');

  useEffect(() => {
    if (!copied) return undefined;
    const timer = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const handleCopy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(liveUrl);
      }
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className={`live-shell live-shell-${connection}`}>
      <div className="live-bar" role="status" aria-label="Live session status">
        <div className="live-bar-main">
          <span className={`live-dot live-dot-${connection}`} aria-hidden="true" />
          <span className="live-connection">{CONNECTION_LABELS[connection] || connection}</span>
          <span className="live-session-name">{session?.name || 'Loading session…'}</span>
          {session && (
            <span className={`live-status-pill live-status-${session.status}`}>
              {STATUS_LABELS[session.status] || session.status}
            </span>
          )}
          {session && <span className="live-revision">rev {session.revision}</span>}
        </div>
        <div className="live-bar-meta">
          {agentActive && (
            <span className="live-agent" role="status">
              <span className="live-agent-dot" aria-hidden="true" />
              Agent editing…
            </span>
          )}
          {connection === 'connected' && (
            <span className="live-viewers" title="Connected viewers">
              {viewers} {viewers === 1 ? 'viewer' : 'viewers'}
            </span>
          )}
          <button type="button" className="btn btn-ghost btn-small" onClick={handleCopy}>
            {copied ? 'Link copied' : 'Copy link'}
          </button>
        </div>
      </div>
      {error && (
        <div className="live-error" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}

export function ReviewBanner({ session, busy, onApprove, onReject }) {
  const [comment, setComment] = useState('');
  const [localError, setLocalError] = useState('');
  const status = session?.status;
  const requestedAt = session?.review_requested_at;

  useEffect(() => {
    setComment('');
    setLocalError('');
  }, [requestedAt, status]);

  if (!session || status === 'draft') return null;

  const handleApprove = async () => {
    setLocalError('');
    await onApprove(comment.trim());
  };

  const handleReject = async () => {
    const trimmed = comment.trim();
    if (!trimmed) {
      setLocalError('Add a comment describing the changes you want.');
      return;
    }
    setLocalError('');
    await onReject(trimmed);
  };

  if (status === 'approved') {
    const approvedFiles = session.approved_files ? Object.keys(session.approved_files) : [];
    return (
      <div className="review-banner review-approved" role="region" aria-label="Design review">
        <div className="review-copy">
          <strong>Approved</strong>
          <span>
            Revision {session.approved_revision ?? session.revision} is locked in
            {approvedFiles.length ? ` — ${approvedFiles.join(', ')} ready for the agent.` : '.'}
          </span>
          {session.review_comment && <span className="review-note">“{session.review_comment}”</span>}
        </div>
      </div>
    );
  }

  if (status === 'rejected') {
    return (
      <div className="review-banner review-rejected" role="region" aria-label="Design review">
        <div className="review-copy">
          <strong>Changes requested</strong>
          <span>
            {session.review_comment
              ? `“${session.review_comment}”`
              : 'Feedback sent to the agent. It will revise the design and request another review.'}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="review-banner review-pending" role="region" aria-label="Design review">
      <div className="review-copy">
        <strong>Review requested</strong>
        <span>
          {session.review_message ||
            'The agent wants your approval before adding this design to your codebase.'}
        </span>
        <span className="review-note">
          You can keep editing — approving freezes the latest revision.
        </span>
      </div>
      <div className="review-controls">
        <input
          type="text"
          className="input review-comment"
          placeholder="Feedback for the agent (required to request changes)"
          aria-label="Review comment"
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          disabled={busy}
        />
        <div className="review-buttons">
          <button
            type="button"
            className="btn btn-primary btn-small"
            onClick={handleApprove}
            disabled={busy}
          >
            {busy ? 'Saving…' : 'Approve'}
          </button>
          <button
            type="button"
            className="btn btn-danger btn-small"
            onClick={handleReject}
            disabled={busy}
          >
            Request changes
          </button>
        </div>
        {localError && (
          <div className="review-error" role="alert">
            {localError}
          </div>
        )}
      </div>
    </div>
  );
}
