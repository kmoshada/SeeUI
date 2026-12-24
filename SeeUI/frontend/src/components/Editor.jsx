import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { Canvas } from './Canvas';
import { CodeViewer } from './CodeViewer';
import { LayersPanel } from './LayersPanel';
import { LiveBar, ReviewBanner } from './LiveBar';
import { ProjectsModal } from './ProjectsModal';
import { PropertiesPanel } from './PropertiesPanel';
import { TemplatesModal } from './TemplatesModal';
import { Toolbar } from './Toolbar';
import { Toolbox } from './Toolbox';
import { WidgetRenderer } from './WidgetRenderer';
import { useDocumentHistory } from '../hooks/useDocumentHistory';
import { useLiveSession } from '../hooks/useLiveSession';
import {
  describeApiError,
  downloadProjectArchive,
  generateCode,
  generateSessionCode,
  getActiveSession,
  getSharedProject,
} from '../lib/api';
import {
  COMPONENT_DEFAULTS,
  DEFAULT_CANVAS_HEIGHT,
  DEFAULT_CANVAS_WIDTH,
  MAX_ZOOM,
  MIN_ZOOM,
  SNAP_GRID,
  TARGETS,
  clampCanvasSize,
  createComponent,
} from '../lib/constants';
import { downloadBlob } from '../lib/download';
import { normalizeDesign } from '../lib/projects';
import { clamp, newId, snapToGrid } from '../lib/utils';

function isEditableElement(element) {
  if (!element) return false;
  const tag = element.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    element.isContentEditable === true
  );
}

const ACTIVE_SESSION_POLL_MS = 2000;
const ACTIVE_SESSION_FRESH_MS = 15 * 60 * 1000;
const ACTIVE_SESSION_STORAGE_KEY = 'seeui:auto-live-session';

function isFreshActiveSession(active) {
  if (!active?.session_id) return false;
  if (Number(active.viewers) > 0) return true;
  const timestamps = [active.opened_at, active.updated_at]
    .map((value) => Date.parse(value || ''))
    .filter(Number.isFinite);
  if (!timestamps.length) return true;
  return Date.now() - Math.max(...timestamps) < ACTIVE_SESSION_FRESH_MS;
}

function activeSessionSignature(active) {
  return [
    active.session_id,
    active.opened_at || '',
    active.updated_at || '',
    active.revision ?? '',
  ].join(':');
}

function readSessionId() {
  if (typeof window === 'undefined') return null;
  const value = new URLSearchParams(window.location.search).get('session');
  const trimmed = value ? value.trim() : '';
  return trimmed || null;
}

function readShareId() {
  if (typeof window === 'undefined') return null;
  const value = new URLSearchParams(window.location.search).get('project');
  const trimmed = value ? value.trim() : '';
  return trimmed || null;
}

function expandSelection(components, ids) {
  if (!ids.length) return [];
  const selected = new Set(ids);
  const groups = new Set();
  for (const component of components) {
    const groupId = component.props?.__groupId;
    if (selected.has(component.id) && groupId) groups.add(groupId);
  }
  if (!groups.size) return ids;
  const expanded = components
    .filter(
      (component) =>
        selected.has(component.id) || groups.has(component.props?.__groupId)
    )
    .map((component) => component.id);
  return expanded.length ? expanded : ids;
}

export default function Editor() {
  const {
    components,
    canvasWidth,
    canvasHeight,
    canUndo,
    canRedo,
    addComponent,
    addComponents,
    moveComponents,
    resizeComponent,
    updateProps,
    updateGeometry,
    deleteComponents,
    duplicateComponents,
    patchComponentProps,
    bringForward,
    sendBackward,
    clear,
    setCanvasSize,
    undo,
    redo,
    syncDocument,
  } = useDocumentHistory();

  const [sessionId, setSessionId] = useState(readSessionId);
  const [shareId] = useState(readShareId);
  const isLive = Boolean(sessionId);

  const [selectedIds, setSelectedIds] = useState([]);
  const selectedId = selectedIds[selectedIds.length - 1] ?? null;
  const clipboardRef = useRef([]);
  const [target, setTarget] = useState('kivy');
  const [panelTab, setPanelTab] = useState('properties');
  const [files, setFiles] = useState({});
  const [activeFile, setActiveFile] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState('');
  const [generatedSignature, setGeneratedSignature] = useState(null);
  const [dragPreview, setDragPreview] = useState(null);
  const [documentName, setDocumentName] = useState('Untitled design');
  const [documentId, setDocumentId] = useState(null);
  const [isPreview, setIsPreview] = useState(false);
  const [leftSidebarOpen, setLeftSidebarOpen] = useState(true);
  const [rightSidebarOpen, setRightSidebarOpen] = useState(true);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [activeModal, setActiveModal] = useState(null);
  const [isArchiving, setIsArchiving] = useState(false);
  const [leftTab, setLeftTab] = useState('widgets');
  const [zoom, setZoom] = useState(1);

  const applyLiveSnapshot = useCallback(
    (snapshot) => {
      if (!snapshot) return;
      if (Array.isArray(snapshot.components)) {
        syncDocument({
          components: snapshot.components,
          canvasWidth: Number.isFinite(snapshot.canvas_width)
            ? snapshot.canvas_width
            : DEFAULT_CANVAS_WIDTH,
          canvasHeight: Number.isFinite(snapshot.canvas_height)
            ? snapshot.canvas_height
            : DEFAULT_CANVAS_HEIGHT,
        });
      }
      if (snapshot.target) {
        setTarget(snapshot.target);
      }
    },
    [syncDocument]
  );

  const live = useLiveSession({ sessionId, onSnapshot: applyLiveSnapshot });
  const { sendOperations } = live;

  useEffect(() => {
    if (sessionId || shareId) return undefined;
    let cancelled = false;
    let inFlight = false;
    const joinActiveSession = async () => {
      if (cancelled || inFlight) return;
      inFlight = true;
      try {
        const active = await getActiveSession();
        if (cancelled || !isFreshActiveSession(active)) return;
        const signature = activeSessionSignature(active);
        try {
          if (
            window.sessionStorage.getItem(ACTIVE_SESSION_STORAGE_KEY) === signature
          ) {
            return;
          }
          window.sessionStorage.setItem(ACTIVE_SESSION_STORAGE_KEY, signature);
        } catch {
          // Ignore storage errors; attaching live is still safe.
        }
        const url = new URL(window.location.href);
        url.search = '';
        url.searchParams.set('session', active.session_id);
        window.history.replaceState({}, '', url);
        setSessionId(active.session_id);
      } catch {
        // Transient polling errors should not interrupt standalone editing.
      } finally {
        inFlight = false;
      }
    };
    joinActiveSession();
    const timer = window.setInterval(joinActiveSession, ACTIVE_SESSION_POLL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [sessionId, shareId]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } })
  );

  const selected = useMemo(
    () => components.find((component) => component.id === selectedId) ?? null,
    [components, selectedId]
  );
  const selectedComponents = useMemo(
    () => components.filter((component) => selectedIds.includes(component.id)),
    [components, selectedIds]
  );

  const targetMeta = TARGETS.find((item) => item.id === target) ?? TARGETS[0];
  const currentSignature = useMemo(
    () => JSON.stringify({ target, canvasWidth, canvasHeight, components }),
    [target, canvasWidth, canvasHeight, components]
  );
  const isStale = Boolean(generatedSignature) && generatedSignature !== currentSignature;

  useEffect(() => {
    setSelectedIds((current) => {
      const valid = current.filter((id) =>
        components.some((component) => component.id === id)
      );
      return valid.length === current.length ? current : valid;
    });
  }, [components]);

  useEffect(() => {
    const approved = live.session;
    if (!approved || approved.status !== 'approved' || !approved.approved_files) return;
    const approvedFiles = approved.approved_files;
    setFiles(approvedFiles);
    setActiveFile((current) =>
      current && approvedFiles[current] ? current : Object.keys(approvedFiles)[0] ?? null
    );
    setGeneratedSignature(
      JSON.stringify({
        target: approved.target,
        canvasWidth: Number.isFinite(approved.canvas_width)
          ? approved.canvas_width
          : DEFAULT_CANVAS_WIDTH,
        canvasHeight: Number.isFinite(approved.canvas_height)
          ? approved.canvas_height
          : DEFAULT_CANVAS_HEIGHT,
        components: approved.components,
      })
    );
  }, [live.session]);

  const applyMoveUpdates = useCallback(
    (updates) => {
      if (!updates.length) return;
      moveComponents(updates);
      if (isLive) {
        sendOperations(
          updates.map((update) => ({
            op: 'update',
            id: update.id,
            x: update.x,
            y: update.y,
          }))
        );
      }
    },
    [isLive, moveComponents, sendOperations]
  );

  const handleAddComponent = useCallback(
    (component) => {
      addComponent(component);
      if (isLive) sendOperations([{ op: 'add', component }]);
    },
    [addComponent, isLive, sendOperations]
  );

  const handleSelect = useCallback(
    (id, event) => {
      const additive = Boolean(event?.shiftKey || event?.metaKey || event?.ctrlKey);
      if (!id) {
        if (!additive) setSelectedIds([]);
        return;
      }
      const expanded = expandSelection(components, [id]);
      if (!additive) {
        setSelectedIds(expanded);
        return;
      }
      setSelectedIds((current) => {
        const currentSet = new Set(current);
        const allSelected = expanded.every((item) => currentSet.has(item));
        if (allSelected) {
          expanded.forEach((item) => currentSet.delete(item));
          return Array.from(currentSet);
        }
        expanded.forEach((item) => currentSet.add(item));
        return Array.from(currentSet);
      });
    },
    [components]
  );

  const handleSelectMany = useCallback(
    (ids, additive) => {
      const expanded = expandSelection(components, ids);
      if (!additive) {
        setSelectedIds(expanded);
        return;
      }
      setSelectedIds((current) => Array.from(new Set([...current, ...expanded])));
    },
    [components]
  );

  const handleResizeComponent = useCallback(
    (id, width, height) => {
      resizeComponent(id, width, height);
      if (isLive) sendOperations([{ op: 'update', id, width, height }]);
    },
    [isLive, resizeComponent, sendOperations]
  );

  const handleUpdateProps = useCallback(
    (id, patch) => {
      updateProps(id, patch);
      if (isLive) sendOperations([{ op: 'update', id, props: patch }]);
    },
    [isLive, sendOperations, updateProps]
  );

  const handleUpdateGeometry = useCallback(
    (id, patch) => {
      updateGeometry(id, patch);
      if (isLive) sendOperations([{ op: 'update', id, ...patch }]);
    },
    [isLive, sendOperations, updateGeometry]
  );

  const applyPropUpdates = useCallback(
    (updates) => {
      if (!updates.length) return;
      patchComponentProps(updates);
      if (!isLive) return;
      const operations = updates.map((update) => {
        if (!update.removeKeys?.length) {
          return { op: 'update', id: update.id, props: update.patch ?? {} };
        }
        const component = components.find((item) => item.id === update.id);
        const props = { ...(component?.props ?? {}), ...(update.patch ?? {}) };
        for (const key of update.removeKeys) delete props[key];
        return { op: 'update', id: update.id, props, replace_props: true };
      });
      sendOperations(operations);
    },
    [components, isLive, patchComponentProps, sendOperations]
  );

  const handleDeleteSelection = useCallback(
    (idsToDelete = selectedIds) => {
      const targetIds = components
        .filter((component) => idsToDelete.includes(component.id))
        .map((component) => component.id);
      if (!targetIds.length) return;
      deleteComponents(targetIds);
      if (isLive) {
        sendOperations(targetIds.map((id) => ({ op: 'delete', id })));
      }
      const targetSet = new Set(targetIds);
      setSelectedIds((current) => current.filter((id) => !targetSet.has(id)));
    },
    [components, deleteComponents, isLive, selectedIds, sendOperations]
  );

  const handleDelete = useCallback(
    (id) => {
      handleDeleteSelection([id]);
    },
    [handleDeleteSelection]
  );

  const handleDuplicateSelection = useCallback(
    (idsToDuplicate = selectedIds) => {
      const targets = components.filter((component) =>
        idsToDuplicate.includes(component.id)
      );
      if (!targets.length) return;
      const items = duplicateComponents(targets.map((component) => component.id));
      if (isLive) {
        sendOperations(
          items.map((item) => ({
            op: 'duplicate',
            id: item.sourceId,
            new_id: item.newId,
          }))
        );
      }
      setSelectedIds(items.map((item) => item.newId));
    },
    [components, duplicateComponents, isLive, selectedIds, sendOperations]
  );

  const handleDuplicate = useCallback(
    (id) => {
      handleDuplicateSelection([id]);
    },
    [handleDuplicateSelection]
  );

  const handleGroup = useCallback(() => {
    const targets = components.filter((component) =>
      selectedIds.includes(component.id)
    );
    if (targets.length < 2) return;
    const groupId = `g-${newId()}`;
    applyPropUpdates(
      targets.map((component) => ({
        id: component.id,
        patch: { __groupId: groupId },
      }))
    );
  }, [applyPropUpdates, components, selectedIds]);

  const handleUngroup = useCallback(() => {
    const groupIds = new Set(
      components
        .filter(
          (component) =>
            selectedIds.includes(component.id) && component.props?.__groupId
        )
        .map((component) => component.props.__groupId)
    );
    if (!groupIds.size) return;
    const targets = components.filter((component) =>
      groupIds.has(component.props?.__groupId)
    );
    applyPropUpdates(
      targets.map((component) => ({
        id: component.id,
        removeKeys: ['__groupId'],
      }))
    );
  }, [applyPropUpdates, components, selectedIds]);

  const handleToggleFlag = useCallback(
    (id, key) => {
      const component = components.find((item) => item.id === id);
      if (!component) return;
      const nextValue = !component.props?.[key];
      applyPropUpdates([{ id, patch: { [key]: nextValue } }]);
      if (key === '__hidden' && nextValue) {
        setSelectedIds((current) => current.filter((item) => item !== id));
      }
    },
    [applyPropUpdates, components]
  );

  const handleToggleLock = useCallback(
    (id) => handleToggleFlag(id, '__locked'),
    [handleToggleFlag]
  );

  const handleToggleHidden = useCallback(
    (id) => handleToggleFlag(id, '__hidden'),
    [handleToggleFlag]
  );

  const handleAlignSelection = useCallback(
    (mode) => {
      const targets = components.filter(
        (component) =>
          selectedIds.includes(component.id) && !component.props?.__locked
      );
      if (targets.length < 2) return;
      const left = Math.min(...targets.map((component) => component.x));
      const right = Math.max(
        ...targets.map((component) => component.x + component.width)
      );
      const top = Math.min(...targets.map((component) => component.y));
      const bottom = Math.max(
        ...targets.map((component) => component.y + component.height)
      );
      const centerX = (left + right) / 2;
      const centerY = (top + bottom) / 2;
      const updates = targets.map((component) => {
        let x = component.x;
        let y = component.y;
        if (mode === 'left') x = left;
        else if (mode === 'right') x = right - component.width;
        else if (mode === 'center') x = centerX - component.width / 2;
        else if (mode === 'top') y = top;
        else if (mode === 'bottom') y = bottom - component.height;
        else if (mode === 'middle') y = centerY - component.height / 2;
        return {
          id: component.id,
          x: Math.round(clamp(x, 0, canvasWidth - component.width)),
          y: Math.round(clamp(y, 0, canvasHeight - component.height)),
        };
      });
      applyMoveUpdates(updates);
    },
    [applyMoveUpdates, canvasHeight, canvasWidth, components, selectedIds]
  );

  const handleDistributeSelection = useCallback(
    (axis) => {
      const targets = components.filter(
        (component) =>
          selectedIds.includes(component.id) && !component.props?.__locked
      );
      if (targets.length < 3) return;
      const horizontal = axis === 'horizontal';
      const sorted = [...targets].sort((a, b) =>
        horizontal ? a.x - b.x : a.y - b.y
      );
      const start = horizontal
        ? Math.min(...sorted.map((component) => component.x))
        : Math.min(...sorted.map((component) => component.y));
      const end = horizontal
        ? Math.max(...sorted.map((component) => component.x + component.width))
        : Math.max(...sorted.map((component) => component.y + component.height));
      const totalSize = sorted.reduce(
        (sum, component) => sum + (horizontal ? component.width : component.height),
        0
      );
      const gap = (end - start - totalSize) / (sorted.length - 1);
      let cursor = start;
      const updates = sorted.map((component) => {
        const position = Math.round(cursor);
        cursor += (horizontal ? component.width : component.height) + gap;
        return horizontal
          ? { id: component.id, x: position, y: component.y }
          : { id: component.id, x: component.x, y: position };
      });
      applyMoveUpdates(updates);
    },
    [applyMoveUpdates, components, selectedIds]
  );

  const handleCopySelection = useCallback(() => {
    const targets = components.filter((component) =>
      selectedIds.includes(component.id)
    );
    if (!targets.length) return;
    clipboardRef.current = targets.map((component) =>
      JSON.parse(JSON.stringify(component))
    );
  }, [components, selectedIds]);

  const handlePasteClipboard = useCallback(() => {
    const source = clipboardRef.current;
    if (!source.length) return;
    const groupMap = new Map();
    const additions = source.map((component) => {
      const props = { ...component.props };
      if (props.__groupId) {
        if (!groupMap.has(props.__groupId)) {
          groupMap.set(props.__groupId, `g-${newId()}`);
        }
        props.__groupId = groupMap.get(props.__groupId);
      }
      return {
        ...component,
        id: newId(),
        x: component.x + 20,
        y: component.y + 20,
        props,
      };
    });
    addComponents(additions);
    if (isLive) {
      sendOperations(
        additions.map((component) => ({ op: 'add', component }))
      );
    }
    setSelectedIds(additions.map((component) => component.id));
  }, [addComponents, isLive, sendOperations]);

  const handleCutSelection = useCallback(() => {
    handleCopySelection();
    handleDeleteSelection();
  }, [handleCopySelection, handleDeleteSelection]);

  const handleBringForward = useCallback(
    (id) => {
      bringForward(id);
      if (isLive) sendOperations([{ op: 'reorder', id, direction: 'forward' }]);
    },
    [bringForward, isLive, sendOperations]
  );

  const handleSendBackward = useCallback(
    (id) => {
      sendBackward(id);
      if (isLive) sendOperations([{ op: 'reorder', id, direction: 'backward' }]);
    },
    [isLive, sendBackward, sendOperations]
  );

  const handleClear = useCallback(() => {
    clear();
    setSelectedIds([]);
    if (isLive) sendOperations([{ op: 'clear' }]);
  }, [clear, isLive, sendOperations]);

  const handleTargetChange = useCallback(
    (nextTarget) => {
      if (nextTarget === target) return;
      setTarget(nextTarget);
      if (isLive) sendOperations([{ op: 'set_target', target: nextTarget }]);
    },
    [isLive, sendOperations, target]
  );

  const handleCanvasSizeChange = useCallback(
    (width, height) => {
      const [nextWidth, nextHeight] = clampCanvasSize(width, height);
      if (nextWidth === canvasWidth && nextHeight === canvasHeight) return;
      setCanvasSize(nextWidth, nextHeight);
      if (isLive) {
        sendOperations([
          { op: 'set_canvas', width: nextWidth, height: nextHeight },
        ]);
      }
    },
    [canvasHeight, canvasWidth, isLive, sendOperations, setCanvasSize]
  );

  const handleZoomChange = useCallback((value) => {
    if (!Number.isFinite(value)) return;
    setZoom(clamp(Math.round(value * 100) / 100, MIN_ZOOM, MAX_ZOOM));
  }, []);

  const handleUndo = useCallback(() => {
    if (!isLive) undo();
  }, [isLive, undo]);

  const handleRedo = useCallback(() => {
    if (!isLive) redo();
  }, [isLive, redo]);

  const handleAddFromToolbox = useCallback(
    (type) => {
      const defaults = COMPONENT_DEFAULTS[type];
      const offset = (components.length % 6) * 16;
      const x = (canvasWidth - defaults.width) / 2 + offset - 40;
      const y = (canvasHeight - defaults.height) / 2 + offset - 80;
      const component = createComponent(type, x, y, canvasWidth, canvasHeight);
      handleAddComponent(component);
      setSelectedIds([component.id]);
    },
    [canvasHeight, canvasWidth, components.length, handleAddComponent]
  );

  const handleDragStart = useCallback((event) => {
    const data = event.active.data.current;
    if (data?.source === 'toolbox') {
      setDragPreview(data.type);
    }
  }, []);

  const handleDragEnd = useCallback(
    (event) => {
      setDragPreview(null);
      const { active, over, delta, activatorEvent } = event;
      if (!over || over.id !== 'canvas') return;

      const data = active.data.current;

      if (data?.source === 'toolbox') {
        const type = data.type;
        const defaults = COMPONENT_DEFAULTS[type];
        if (!defaults) return;

        const safeZoom = zoom > 0 ? zoom : 1;
        let pointerX = canvasWidth / 2;
        let pointerY = canvasHeight / 2;
        if (typeof activatorEvent?.clientX === 'number' && over.rect) {
          pointerX = (activatorEvent.clientX + delta.x - over.rect.left) / safeZoom;
          pointerY = (activatorEvent.clientY + delta.y - over.rect.top) / safeZoom;
        }

        let x = pointerX - defaults.width / 2;
        let y = pointerY - defaults.height / 2;
        if (snapEnabled) {
          x = snapToGrid(x, SNAP_GRID);
          y = snapToGrid(y, SNAP_GRID);
        }
        const component = createComponent(type, x, y, canvasWidth, canvasHeight);
        handleAddComponent(component);
        setSelectedIds([component.id]);
        return;
      }

      if (data?.source === 'canvas') {
        const component = components.find((item) => item.id === active.id);
        if (!component) return;
        const safeZoom = zoom > 0 ? zoom : 1;
        const rawDx = delta.x / safeZoom;
        const rawDy = delta.y / safeZoom;
        const movingIds =
          selectedIds.length > 1 && selectedIds.includes(component.id)
            ? selectedIds
            : [component.id];
        const moving = components.filter(
          (item) => movingIds.includes(item.id) && !item.props?.__locked
        );
        if (!moving.length) return;

        const minX = Math.min(...moving.map((item) => item.x));
        const maxX = Math.max(...moving.map((item) => item.x + item.width));
        const minY = Math.min(...moving.map((item) => item.y));
        const maxY = Math.max(...moving.map((item) => item.y + item.height));
        let dx = snapEnabled
          ? snapToGrid(component.x + rawDx, SNAP_GRID) - component.x
          : Math.round(rawDx);
        let dy = snapEnabled
          ? snapToGrid(component.y + rawDy, SNAP_GRID) - component.y
          : Math.round(rawDy);
        dx = clamp(dx, -minX, canvasWidth - maxX);
        dy = clamp(dy, -minY, canvasHeight - maxY);
        applyMoveUpdates(
          moving.map((item) => ({
            id: item.id,
            x: item.x + dx,
            y: item.y + dy,
          }))
        );
      }
    },
    [
      applyMoveUpdates,
      canvasHeight,
      canvasWidth,
      components,
      handleAddComponent,
      selectedIds,
      snapEnabled,
      zoom,
    ]
  );

  const handleDragCancel = useCallback(() => {
    setDragPreview(null);
  }, []);

  const handleGenerate = useCallback(async () => {
    if (isGenerating) return;
    setIsGenerating(true);
    setError('');
    try {
      const data = isLive
        ? await generateSessionCode(sessionId, target)
        : await generateCode(
            target,
            components,
            canvasWidth,
            canvasHeight,
            documentName
          );
      const nextFiles = data?.files ?? {};
      setFiles(nextFiles);
      setActiveFile(Object.keys(nextFiles)[0] ?? null);
      setGeneratedSignature(
        JSON.stringify({ target, canvasWidth, canvasHeight, components })
      );
      setPanelTab('code');
    } catch (err) {
      setError(`Generation failed: ${describeApiError(err)}`);
      setPanelTab('code');
    } finally {
      setIsGenerating(false);
    }
  }, [
    canvasHeight,
    canvasWidth,
    components,
    documentName,
    isGenerating,
    isLive,
    sessionId,
    target,
  ]);

  const handleDownloadArchive = useCallback(async () => {
    if (isArchiving) return;
    setIsArchiving(true);
    setError('');
    try {
      const { blob, filename } = await downloadProjectArchive({
        target,
        components,
        canvasWidth,
        canvasHeight,
        name: documentName,
      });
      downloadBlob(filename, blob);
    } catch (err) {
      setError(`Archive export failed: ${describeApiError(err)}`);
    } finally {
      setIsArchiving(false);
    }
  }, [
    canvasHeight,
    canvasWidth,
    components,
    documentName,
    isArchiving,
    target,
  ]);

  const handleLoadDesign = useCallback(
    async (rawDesign) => {
      try {
        const design = normalizeDesign(rawDesign);
        if (isLive) {
          const operations = [
            {
              op: 'set_canvas',
              width: design.canvasWidth,
              height: design.canvasHeight,
            },
          ];
          if (design.target && design.target !== target) {
            operations.push({ op: 'set_target', target: design.target });
          }
          operations.push({ op: 'replace_all', components: design.components });
          const result = await sendOperations(operations);
          if (!result) {
            setError('Could not load the design into this live session.');
            return;
          }
        } else {
          syncDocument({
            components: design.components,
            canvasWidth: design.canvasWidth,
            canvasHeight: design.canvasHeight,
          });
          if (design.target) setTarget(design.target);
        }
        setDocumentName(design.name || 'Untitled design');
        setDocumentId(design.id || null);
        setSelectedIds([]);
        setPanelTab('properties');
        setIsPreview(false);
        setError('');
      } catch (err) {
        setError(`Could not load design: ${err?.message || 'Invalid design.'}`);
      }
    },
    [isLive, sendOperations, syncDocument, target]
  );

  const handleApplyTemplate = useCallback(
    async (template) => {
      await handleLoadDesign({ ...template, target });
    },
    [handleLoadDesign, target]
  );

  useEffect(() => {
    if (!shareId || isLive) return undefined;
    let cancelled = false;
    getSharedProject(shareId)
      .then((payload) => {
        if (cancelled || !payload?.project) return;
        handleLoadDesign({ ...payload.project, id: undefined });
      })
      .catch((err) => {
        if (!cancelled) setError(`Could not load shared project: ${describeApiError(err)}`);
      });
    return () => {
      cancelled = true;
    };
  }, [handleLoadDesign, isLive, shareId]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (isEditableElement(event.target)) return;
      const mod = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();
      const hasSelection = selectedIds.length > 0;

      if (mod && key === 'z') {
        if (isLive) return;
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && key === 'y') {
        if (isLive) return;
        event.preventDefault();
        redo();
        return;
      }
      if (mod && key === 's') {
        event.preventDefault();
        setActiveModal('projects');
        return;
      }
      if (mod && key === 'd') {
        if (!hasSelection) return;
        event.preventDefault();
        handleDuplicateSelection();
        return;
      }
      if (mod && key === 'c') {
        if (!hasSelection) return;
        event.preventDefault();
        handleCopySelection();
        return;
      }
      if (mod && key === 'x') {
        if (!hasSelection) return;
        event.preventDefault();
        handleCutSelection();
        return;
      }
      if (mod && key === 'v') {
        if (!clipboardRef.current.length) return;
        event.preventDefault();
        handlePasteClipboard();
        return;
      }
      if (mod && key === 'g') {
        if (!hasSelection) return;
        event.preventDefault();
        if (event.shiftKey) handleUngroup();
        else handleGroup();
        return;
      }
      if (mod && (event.key === '=' || event.key === '+')) {
        event.preventDefault();
        handleZoomChange(zoom + 0.1);
        return;
      }
      if (mod && event.key === '-') {
        event.preventDefault();
        handleZoomChange(zoom - 0.1);
        return;
      }
      if (mod && event.key === '0') {
        event.preventDefault();
        handleZoomChange(1);
        return;
      }
      if (event.key === 'Delete' || event.key === 'Backspace') {
        if (!hasSelection) return;
        event.preventDefault();
        handleDeleteSelection();
        return;
      }
      if (event.key === 'Escape') {
        setSelectedIds([]);
        return;
      }
      if (
        hasSelection &&
        ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)
      ) {
        const targets = components.filter(
          (item) =>
            selectedIds.includes(item.id) && !item.props?.__locked
        );
        if (!targets.length) return;
        event.preventDefault();
        const step = event.shiftKey ? 10 : 1;
        let dx = 0;
        let dy = 0;
        if (event.key === 'ArrowLeft') dx = -step;
        else if (event.key === 'ArrowRight') dx = step;
        else if (event.key === 'ArrowUp') dy = -step;
        else if (event.key === 'ArrowDown') dy = step;
        applyMoveUpdates(
          targets.map((component) => ({
            id: component.id,
            x: clamp(component.x + dx, 0, canvasWidth - component.width),
            y: clamp(component.y + dy, 0, canvasHeight - component.height),
          }))
        );
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    applyMoveUpdates,
    canvasHeight,
    canvasWidth,
    components,
    handleCopySelection,
    handleCutSelection,
    handleDeleteSelection,
    handleDuplicateSelection,
    handleGroup,
    handlePasteClipboard,
    handleUngroup,
    handleZoomChange,
    isLive,
    redo,
    selectedIds,
    undo,
    zoom,
  ]);

  const fileCount = Object.keys(files).length;
  const previewDefaults = dragPreview ? COMPONENT_DEFAULTS[dragPreview] : null;

  return (
    <div className="editor">
      <Toolbar
        target={target}
        onTargetChange={handleTargetChange}
        onGenerate={handleGenerate}
        onUndo={handleUndo}
        onRedo={handleRedo}
        canUndo={!isLive && canUndo}
        canRedo={!isLive && canRedo}
        isGenerating={isGenerating}
        componentCount={components.length}
        onClear={handleClear}
        onOpenTemplates={() => setActiveModal('templates')}
        onOpenProjects={() => setActiveModal('projects')}
        isPreview={isPreview}
        onTogglePreview={() => setIsPreview((current) => !current)}
      />

      {isLive && (
        <>
          <LiveBar
            session={live.session}
            connection={live.connection}
            viewers={live.viewers}
            agentActive={live.agentActive}
            error={live.error}
          />
          <ReviewBanner
            session={live.session}
            busy={live.busy}
            onApprove={live.approveReview}
            onReject={live.rejectReview}
          />
        </>
      )}

      <DndContext
        sensors={sensors}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={handleDragCancel}
      >
        <div className={`editor-body${isPreview ? ' is-preview' : ''}`}>
          {!isPreview && !leftSidebarOpen && (
            <button
              type="button"
              className="sidebar-expand-btn sidebar-expand-left"
              onClick={() => setLeftSidebarOpen(true)}
              aria-label="Show left sidebar"
              title="Show left sidebar"
            >
              ›
            </button>
          )}
          {!isPreview && leftSidebarOpen && (
            <aside className="sidebar sidebar-left">
              <div className="panel-tabs" role="tablist" aria-label="Library">
                <button
                  type="button"
                  role="tab"
                  aria-selected={leftTab === 'widgets'}
                  className={`panel-tab${leftTab === 'widgets' ? ' is-active' : ''}`}
                  onClick={() => setLeftTab('widgets')}
                >
                  Widgets
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={leftTab === 'layers'}
                  className={`panel-tab${leftTab === 'layers' ? ' is-active' : ''}`}
                  onClick={() => setLeftTab('layers')}
                >
                  Layers
                  {components.length > 0 && (
                    <span className="tab-count">{components.length}</span>
                  )}
                </button>
                <button
                  type="button"
                  className="sidebar-toggle-btn"
                  onClick={() => setLeftSidebarOpen(false)}
                  aria-label="Hide left sidebar"
                  title="Hide left sidebar"
                >
                  ‹
                </button>
              </div>
              <div className="panel-body">
                {leftTab === 'widgets' ? (
                  <Toolbox onAdd={handleAddFromToolbox} />
                ) : (
                  <LayersPanel
                    components={components}
                    selectedId={selectedId}
                    selectedIds={selectedIds}
                    onSelect={handleSelect}
                    onSelectMany={handleSelectMany}
                    onBringForward={handleBringForward}
                    onSendBackward={handleSendBackward}
                    onDelete={handleDelete}
                    onToggleLock={handleToggleLock}
                    onToggleHidden={handleToggleHidden}
                  />
                )}
              </div>
            </aside>
          )}

          <Canvas
            components={components}
            selectedId={selectedId}
            selectedIds={selectedIds}
            onSelect={handleSelect}
            onSelectMany={handleSelectMany}
            onResize={handleResizeComponent}
            canvasWidth={canvasWidth}
            canvasHeight={canvasHeight}
            onCanvasSizeChange={handleCanvasSizeChange}
            preview={isPreview}
            snapToGrid={snapEnabled}
            onSnapToGridChange={setSnapEnabled}
            zoom={zoom}
            onZoomChange={handleZoomChange}
          />

          {!isPreview && !rightSidebarOpen && (
            <button
              type="button"
              className="sidebar-expand-btn sidebar-expand-right"
              onClick={() => setRightSidebarOpen(true)}
              aria-label="Show right sidebar"
              title="Show right sidebar"
            >
              ‹
            </button>
          )}
          {!isPreview && rightSidebarOpen && (
          <aside className="sidebar sidebar-right">
            <div className="panel-tabs" role="tablist" aria-label="Inspector">
              <button
                type="button"
                role="tab"
                aria-selected={panelTab === 'properties'}
                className={`panel-tab${panelTab === 'properties' ? ' is-active' : ''}`}
                onClick={() => setPanelTab('properties')}
              >
                Properties
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={panelTab === 'code'}
                className={`panel-tab${panelTab === 'code' ? ' is-active' : ''}`}
                onClick={() => setPanelTab('code')}
              >
                Code
                {fileCount > 0 && <span className={`tab-dot${isStale ? ' is-stale' : ''}`} />}
              </button>
              <button
                type="button"
                className="sidebar-toggle-btn"
                onClick={() => setRightSidebarOpen(false)}
                aria-label="Hide right sidebar"
                title="Hide right sidebar"
              >
                ›
              </button>
            </div>
            <div className="panel-body">
              {panelTab === 'properties' ? (
                <PropertiesPanel
                  component={selected}
                  selectedComponents={selectedComponents}
                  onChangeProps={handleUpdateProps}
                  onChangeGeometry={handleUpdateGeometry}
                  onDuplicate={handleDuplicate}
                  onDelete={handleDelete}
                  onBringForward={handleBringForward}
                  onSendBackward={handleSendBackward}
                  onAlign={handleAlignSelection}
                  onDistribute={handleDistributeSelection}
                  onGroup={handleGroup}
                  onUngroup={handleUngroup}
                  onDuplicateSelection={handleDuplicateSelection}
                  onDeleteSelection={handleDeleteSelection}
                  canvasWidth={canvasWidth}
                  canvasHeight={canvasHeight}
                />
              ) : (
                <CodeViewer
                  target={target}
                  files={files}
                  activeFile={activeFile}
                  onActiveFile={setActiveFile}
                  onGenerate={handleGenerate}
                  isGenerating={isGenerating}
                  error={error}
                  isStale={isStale}
                  onDownloadArchive={handleDownloadArchive}
                  isArchiving={isArchiving}
                />
              )}
            </div>
          </aside>
          )}
        </div>

        <DragOverlay dropAnimation={null}>
          {dragPreview && previewDefaults ? (
            <div className="drag-overlay-card">
              <div
                className="drag-overlay-preview"
                style={{ width: previewDefaults.width, height: previewDefaults.height }}
              >
                <WidgetRenderer type={dragPreview} props={previewDefaults.props} />
              </div>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      <footer className="statusbar">
        <span>
          {components.length} {components.length === 1 ? 'widget' : 'widgets'}
        </span>
        <span className="statusbar-sep">·</span>
        <span>Target: {targetMeta.label}</span>
        <span className="statusbar-spacer" />
        <span className="statusbar-hint">
          {isPreview
            ? 'Preview mode · click Exit preview to keep editing'
            : isLive
              ? 'Live session · changes sync in real time'
              : 'Del remove · Ctrl+D duplicate · Ctrl+Z undo · Arrows nudge · Ctrl+scroll zoom'}
        </span>
      </footer>

      <TemplatesModal
        open={activeModal === 'templates'}
        onClose={() => setActiveModal(null)}
        onApply={handleApplyTemplate}
      />
      <ProjectsModal
        open={activeModal === 'projects'}
        onClose={() => setActiveModal(null)}
        onLoad={handleLoadDesign}
        onSaved={(saved) => setDocumentId(saved.id)}
        design={{
          id: documentId || undefined,
          name: documentName,
          target,
          canvasWidth,
          canvasHeight,
          components,
        }}
      />
    </div>
  );
}
