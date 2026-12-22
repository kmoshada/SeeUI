import { useCallback, useEffect, useMemo, useState } from 'react';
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

function readSessionId() {
  if (typeof window === 'undefined') return null;
  const value = new URLSearchParams(window.location.search).get('session');
  const trimmed = value ? value.trim() : '';
  return trimmed || null;
}

export default function Editor() {
  const {
    components,
    canvasWidth,
    canvasHeight,
    canUndo,
    canRedo,
    addComponent,
    moveComponent,
    resizeComponent,
    updateProps,
    updateGeometry,
    deleteComponent,
    duplicateComponent,
    bringForward,
    sendBackward,
    clear,
    setCanvasSize,
    undo,
    redo,
    syncDocument,
  } = useDocumentHistory();

  const [sessionId] = useState(readSessionId);
  const isLive = Boolean(sessionId);

  const [selectedId, setSelectedId] = useState(null);
  const [target, setTarget] = useState('kivy');
  const [panelTab, setPanelTab] = useState('properties');
  const [files, setFiles] = useState({});
  const [activeFile, setActiveFile] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState('');
  const [generatedSignature, setGeneratedSignature] = useState(null);
  const [dragPreview, setDragPreview] = useState(null);
  const [documentName, setDocumentName] = useState('Untitled design');
  const [isPreview, setIsPreview] = useState(false);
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

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } })
  );

  const selected = useMemo(
    () => components.find((component) => component.id === selectedId) ?? null,
    [components, selectedId]
  );

  const targetMeta = TARGETS.find((item) => item.id === target) ?? TARGETS[0];
  const currentSignature = useMemo(
    () => JSON.stringify({ target, canvasWidth, canvasHeight, components }),
    [target, canvasWidth, canvasHeight, components]
  );
  const isStale = Boolean(generatedSignature) && generatedSignature !== currentSignature;

  useEffect(() => {
    if (selectedId && !components.some((component) => component.id === selectedId)) {
      setSelectedId(null);
    }
  }, [components, selectedId]);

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

  const handleAddComponent = useCallback(
    (component) => {
      addComponent(component);
      if (isLive) sendOperations([{ op: 'add', component }]);
    },
    [addComponent, isLive, sendOperations]
  );

  const handleMoveComponent = useCallback(
    (id, x, y) => {
      moveComponent(id, x, y);
      if (isLive) sendOperations([{ op: 'update', id, x, y }]);
    },
    [isLive, moveComponent, sendOperations]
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

  const handleDelete = useCallback(
    (id) => {
      deleteComponent(id);
      if (isLive) sendOperations([{ op: 'delete', id }]);
      setSelectedId((current) => (current === id ? null : current));
    },
    [deleteComponent, isLive, sendOperations]
  );

  const handleDuplicate = useCallback(
    (id) => {
      if (!components.some((component) => component.id === id)) return;
      const newComponentId = newId();
      const copyId = duplicateComponent(id, newComponentId);
      if (isLive) sendOperations([{ op: 'duplicate', id, new_id: newComponentId }]);
      setSelectedId(copyId);
    },
    [components, duplicateComponent, isLive, sendOperations]
  );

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
    setSelectedId(null);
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
      setSelectedId(component.id);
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
        setSelectedId(component.id);
        return;
      }

      if (data?.source === 'canvas') {
        const component = components.find((item) => item.id === active.id);
        if (!component) return;
        const safeZoom = zoom > 0 ? zoom : 1;
        let x = clamp(
          component.x + delta.x / safeZoom,
          0,
          canvasWidth - component.width
        );
        let y = clamp(
          component.y + delta.y / safeZoom,
          0,
          canvasHeight - component.height
        );
        if (snapEnabled) {
          x = clamp(snapToGrid(x, SNAP_GRID), 0, canvasWidth - component.width);
          y = clamp(snapToGrid(y, SNAP_GRID), 0, canvasHeight - component.height);
        }
        handleMoveComponent(component.id, x, y);
      }
    },
    [
      canvasHeight,
      canvasWidth,
      components,
      handleAddComponent,
      handleMoveComponent,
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
        setSelectedId(null);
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
    const handleKeyDown = (event) => {
      if (isEditableElement(event.target)) return;
      const mod = event.metaKey || event.ctrlKey;

      if (mod && event.key.toLowerCase() === 'z') {
        if (isLive) return;
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && event.key.toLowerCase() === 'y') {
        if (isLive) return;
        event.preventDefault();
        redo();
        return;
      }
      if (mod && event.key.toLowerCase() === 'd') {
        if (!selectedId) return;
        event.preventDefault();
        handleDuplicate(selectedId);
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
        if (!selectedId) return;
        event.preventDefault();
        handleDelete(selectedId);
        return;
      }
      if (event.key === 'Escape') {
        setSelectedId(null);
        return;
      }
      if (
        selectedId &&
        ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)
      ) {
        const component = components.find((item) => item.id === selectedId);
        if (!component) return;
        event.preventDefault();
        const step = event.shiftKey ? 10 : 1;
        let dx = 0;
        let dy = 0;
        if (event.key === 'ArrowLeft') dx = -step;
        else if (event.key === 'ArrowRight') dx = step;
        else if (event.key === 'ArrowUp') dy = -step;
        else if (event.key === 'ArrowDown') dy = step;
        handleMoveComponent(
          component.id,
          clamp(component.x + dx, 0, canvasWidth - component.width),
          clamp(component.y + dy, 0, canvasHeight - component.height)
        );
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    canvasHeight,
    canvasWidth,
    components,
    handleDelete,
    handleDuplicate,
    handleMoveComponent,
    handleZoomChange,
    isLive,
    redo,
    selectedId,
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
          {!isPreview && (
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
              </div>
              <div className="panel-body">
                {leftTab === 'widgets' ? (
                  <Toolbox onAdd={handleAddFromToolbox} />
                ) : (
                  <LayersPanel
                    components={components}
                    selectedId={selectedId}
                    onSelect={setSelectedId}
                    onBringForward={handleBringForward}
                    onSendBackward={handleSendBackward}
                    onDelete={handleDelete}
                  />
                )}
              </div>
            </aside>
          )}

          <Canvas
            components={components}
            selectedId={selectedId}
            onSelect={setSelectedId}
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

          {!isPreview && (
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
            </div>
            <div className="panel-body">
              {panelTab === 'properties' ? (
                <PropertiesPanel
                  component={selected}
                  onChangeProps={handleUpdateProps}
                  onChangeGeometry={handleUpdateGeometry}
                  onDuplicate={handleDuplicate}
                  onDelete={handleDelete}
                  onBringForward={handleBringForward}
                  onSendBackward={handleSendBackward}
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
        design={{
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
