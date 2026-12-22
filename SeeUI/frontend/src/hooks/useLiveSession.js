import { useCallback, useEffect, useRef, useState } from 'react';
import {
  applySessionOperations,
  approveSessionReview,
  describeApiError,
  getSession,
  rejectSessionReview,
  requestSessionReview,
  sessionSocketUrl,
} from '../lib/api';

const RECONNECT_DELAYS = [500, 1000, 2000, 4000, 8000];
const AGENT_ACTIVITY_MS = 4000;

function createClientId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `browser-${crypto.randomUUID()}`;
  }
  return `browser-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Connects the editor to a shared live session.
 *
 * Local edits are applied optimistically by the editor and sent to the server
 * as ordered operations. Server snapshots (own responses, agent edits, review
 * decisions, or reconnect resyncs) are queued while requests are in flight and
 * reconciled once all pending requests settle, so the server remains the single
 * source of truth.
 */
export function useLiveSession({ sessionId, onSnapshot }) {
  const isLive = Boolean(sessionId);
  const [session, setSession] = useState(null);
  const [connection, setConnection] = useState(isLive ? 'connecting' : 'idle');
  const [viewers, setViewers] = useState(0);
  const [agentActive, setAgentActive] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const clientIdRef = useRef(createClientId());
  const onSnapshotRef = useRef(onSnapshot);
  useEffect(() => {
    onSnapshotRef.current = onSnapshot;
  }, [onSnapshot]);

  const pendingRef = useRef(0);
  const chainRef = useRef(Promise.resolve());
  const latestSnapshotRef = useRef(null);
  const latestForceRef = useRef(false);
  const serverRevisionRef = useRef(0);
  const appliedRevisionRef = useRef(0);
  const activeSessionRef = useRef(sessionId || null);
  const agentTimerRef = useRef(null);

  const applyLatestSnapshot = useCallback(() => {
    if (pendingRef.current > 0) return;
    const view = latestSnapshotRef.current;
    if (!view) return;
    if (view.revision < appliedRevisionRef.current) {
      latestSnapshotRef.current = null;
      latestForceRef.current = false;
      return;
    }
    const force = latestForceRef.current;
    if (view.revision === appliedRevisionRef.current && !force) {
      latestSnapshotRef.current = null;
      latestForceRef.current = false;
      return;
    }
    latestSnapshotRef.current = null;
    latestForceRef.current = false;
    appliedRevisionRef.current = view.revision;
    setSession(view);
    onSnapshotRef.current?.(view);
  }, []);

  const handleServerSession = useCallback(
    (view, { force = false } = {}) => {
      if (!view || !view.id || view.id !== activeSessionRef.current) return;
      if (view.revision < serverRevisionRef.current) return;
      serverRevisionRef.current = view.revision;
      const queued = latestSnapshotRef.current;
      if (!queued || view.revision >= queued.revision) {
        latestSnapshotRef.current = view;
        latestForceRef.current = latestForceRef.current || force;
      }
      setSession(view);
      applyLatestSnapshot();
    },
    [applyLatestSnapshot]
  );

  const markAgentActive = useCallback(() => {
    setAgentActive(true);
    if (agentTimerRef.current) clearTimeout(agentTimerRef.current);
    agentTimerRef.current = setTimeout(() => {
      agentTimerRef.current = null;
      setAgentActive(false);
    }, AGENT_ACTIVITY_MS);
  }, []);

  const forceResync = useCallback(
    (sid) => {
      getSession(sid)
        .then((view) => {
          if (activeSessionRef.current === sid) {
            handleServerSession(view, { force: true });
          }
        })
        .catch(() => {});
    },
    [handleServerSession]
  );

  const sendOperations = useCallback(
    (operations) => {
      const sid = activeSessionRef.current;
      const ops = Array.isArray(operations) ? operations.filter(Boolean) : [];
      if (!sid || !ops.length) return Promise.resolve(null);
      pendingRef.current += 1;
      const run = async () => {
        try {
          const view = await applySessionOperations(sid, ops, clientIdRef.current);
          if (activeSessionRef.current !== sid) return view;
          handleServerSession(view, { force: true });
          return view;
        } catch (err) {
          if (activeSessionRef.current === sid) {
            setError(`Sync failed: ${describeApiError(err)}`);
            latestForceRef.current = true;
            forceResync(sid);
          }
          return null;
        } finally {
          pendingRef.current = Math.max(0, pendingRef.current - 1);
          if (activeSessionRef.current === sid) applyLatestSnapshot();
        }
      };
      const next = chainRef.current.then(run, run);
      chainRef.current = next.catch(() => null);
      return next;
    },
    [applyLatestSnapshot, forceResync, handleServerSession]
  );

  const runReviewAction = useCallback(
    (action) => {
      const sid = activeSessionRef.current;
      if (!sid) return Promise.resolve(null);
      setBusy(true);
      setError('');
      const run = async () => {
        try {
          const view = await action(sid);
          if (activeSessionRef.current === sid) {
            handleServerSession(view, { force: true });
          }
          return view;
        } catch (err) {
          if (activeSessionRef.current === sid) setError(describeApiError(err));
          return null;
        } finally {
          if (activeSessionRef.current === sid) setBusy(false);
        }
      };
      const next = chainRef.current.then(run, run);
      chainRef.current = next.catch(() => null);
      return next;
    },
    [handleServerSession]
  );

  const requestReview = useCallback(
    (message = '') => runReviewAction((sid) => requestSessionReview(sid, message)),
    [runReviewAction]
  );

  const approveReview = useCallback(
    (comment = '') => runReviewAction((sid) => approveSessionReview(sid, comment)),
    [runReviewAction]
  );

  const rejectReview = useCallback(
    (comment = '') => runReviewAction((sid) => rejectSessionReview(sid, comment)),
    [runReviewAction]
  );

  const refresh = useCallback(() => {
    const sid = activeSessionRef.current;
    if (!sid) return Promise.resolve(null);
    return getSession(sid)
      .then((view) => {
        if (activeSessionRef.current === sid) {
          handleServerSession(view, { force: true });
        }
        return view;
      })
      .catch((err) => {
        if (activeSessionRef.current === sid) setError(describeApiError(err));
        return null;
      });
  }, [handleServerSession]);

  useEffect(() => {
    activeSessionRef.current = sessionId || null;
    pendingRef.current = 0;
    chainRef.current = Promise.resolve();
    latestSnapshotRef.current = null;
    latestForceRef.current = false;
    serverRevisionRef.current = 0;
    appliedRevisionRef.current = 0;
    setSession(null);
    setViewers(0);
    setAgentActive(false);
    setBusy(false);
    setError('');

    if (!sessionId) {
      setConnection('idle');
      return undefined;
    }

    setConnection('connecting');
    let disposed = false;
    let socket = null;
    let reconnectTimer = null;
    let pingTimer = null;
    let attempt = 0;
    let pingId = 0;
    let serverClosed = false;

    getSession(sessionId)
      .then((view) => {
        if (!disposed) handleServerSession(view);
      })
      .catch((err) => {
        if (disposed) return;
        setError(describeApiError(err));
        setConnection('error');
      });

    const clearPing = () => {
      if (pingTimer) {
        clearInterval(pingTimer);
        pingTimer = null;
      }
    };

    const scheduleReconnect = () => {
      if (disposed || serverClosed) return;
      setConnection('reconnecting');
      const delay = RECONNECT_DELAYS[Math.min(attempt, RECONNECT_DELAYS.length - 1)];
      attempt += 1;
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        connect();
      }, delay);
    };

    const connect = () => {
      if (disposed || serverClosed) return;
      setConnection(attempt === 0 ? 'connecting' : 'reconnecting');
      let ws;
      try {
        ws = new WebSocket(sessionSocketUrl(sessionId));
      } catch {
        scheduleReconnect();
        return;
      }
      socket = ws;

      ws.onopen = () => {
        if (disposed || socket !== ws) return;
        attempt = 0;
        setConnection('connected');
        setError('');
        clearPing();
        pingTimer = setInterval(() => {
          if (ws.readyState === 1) {
            try {
              ws.send(JSON.stringify({ type: 'ping', id: ++pingId }));
            } catch {
              // Ignore transient send errors; onclose will reconnect.
            }
          }
        }, 30000);
      };

      ws.onmessage = (event) => {
        if (disposed || socket !== ws) return;
        let message;
        try {
          message = JSON.parse(event.data);
        } catch {
          return;
        }
        if (!message || typeof message !== 'object') return;
        if (message.type === 'session' && message.session) {
          if (message.actor === 'agent') markAgentActive();
          handleServerSession(message.session, { force: message.event === 'snapshot' });
        } else if (message.type === 'presence') {
          setViewers(Number(message.viewers) || 0);
        } else if (message.type === 'closed') {
          serverClosed = true;
          setError('This live session was closed.');
          setConnection('error');
          try {
            ws.close();
          } catch {
            // Ignore close errors.
          }
        }
      };

      ws.onclose = (event) => {
        if (socket !== ws) return;
        clearPing();
        if (disposed) return;
        setViewers(0);
        if (event.code === 4404) {
          setError('Live session not found.');
          setConnection('error');
          return;
        }
        if (serverClosed) {
          setConnection('error');
          return;
        }
        scheduleReconnect();
      };

      ws.onerror = () => {
        // The close handler performs cleanup and reconnection.
      };
    };

    connect();

    return () => {
      disposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      clearPing();
      if (agentTimerRef.current) {
        clearTimeout(agentTimerRef.current);
        agentTimerRef.current = null;
      }
      if (socket) {
        socket.onopen = null;
        socket.onmessage = null;
        socket.onclose = null;
        socket.onerror = null;
        try {
          socket.close();
        } catch {
          // Ignore close errors.
        }
      }
      if (activeSessionRef.current === sessionId) {
        activeSessionRef.current = null;
      }
    };
  }, [sessionId, handleServerSession, markAgentActive]);

  return {
    isLive,
    session,
    connection,
    viewers,
    agentActive,
    error,
    busy,
    sendOperations,
    requestReview,
    approveReview,
    rejectReview,
    refresh,
    clearError: useCallback(() => setError(''), []),
  };
}
