import { useCallback, useReducer } from 'react';
import {
  DEFAULT_CANVAS_HEIGHT,
  DEFAULT_CANVAS_WIDTH,
  clampCanvasDimension,
  clampComponentGeometry,
} from '../lib/constants';
import { newId } from '../lib/utils';

const HISTORY_LIMIT = 60;
const COALESCE_MS = 600;
const COALESCED_ACTIONS = new Set(['updateProps', 'updateGeometry']);

const initialState = {
  past: [],
  components: [],
  canvasWidth: DEFAULT_CANVAS_WIDTH,
  canvasHeight: DEFAULT_CANVAS_HEIGHT,
  future: [],
  lastAction: null,
  lastAt: 0,
};

function sameComponents(a, b) {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  return JSON.stringify(a) === JSON.stringify(b);
}

function snapshotOf(state) {
  return {
    components: state.components,
    canvasWidth: state.canvasWidth,
    canvasHeight: state.canvasHeight,
  };
}

function sameSnapshot(a, b) {
  return (
    a.canvasWidth === b.canvasWidth &&
    a.canvasHeight === b.canvasHeight &&
    sameComponents(a.components, b.components)
  );
}

function clampGeometry(component, canvasWidth, canvasHeight) {
  return clampComponentGeometry(component, canvasWidth, canvasHeight);
}

function commit(state, next, actionType) {
  const now = Date.now();
  const coalesce =
    COALESCED_ACTIONS.has(actionType) &&
    state.lastAction === actionType &&
    now - state.lastAt < COALESCE_MS;

  return {
    past: coalesce
      ? state.past
      : [...state.past.slice(-(HISTORY_LIMIT - 1)), snapshotOf(state)],
    components: next.components,
    canvasWidth: next.canvasWidth,
    canvasHeight: next.canvasHeight,
    future: [],
    lastAction: actionType,
    lastAt: now,
  };
}

function commitComponents(state, components, actionType) {
  return commit(
    state,
    {
      components,
      canvasWidth: state.canvasWidth,
      canvasHeight: state.canvasHeight,
    },
    actionType
  );
}

function updateById(components, id, updater, canvasWidth, canvasHeight) {
  return components.map((component) =>
    component.id === id
      ? clampGeometry(updater(component), canvasWidth, canvasHeight)
      : component
  );
}

function reorder(state, id, direction) {
  const index = state.components.findIndex((component) => component.id === id);
  const targetIndex = index + direction;
  if (index === -1 || targetIndex < 0 || targetIndex >= state.components.length) {
    return state;
  }
  const next = [...state.components];
  const [moved] = next.splice(index, 1);
  next.splice(targetIndex, 0, moved);
  return commitComponents(state, next, direction > 0 ? 'bringForward' : 'sendBackward');
}

function reducer(state, action) {
  switch (action.type) {
    case 'add':
      return commitComponents(
        state,
        [
          ...state.components,
          clampGeometry(action.component, state.canvasWidth, state.canvasHeight),
        ],
        'add'
      );

    case 'addMany': {
      const additions = action.components.map((component) =>
        clampGeometry(component, state.canvasWidth, state.canvasHeight)
      );
      if (!additions.length) return state;
      return commitComponents(state, [...state.components, ...additions], 'add');
    }

    case 'move':
      return commitComponents(
        state,
        updateById(
          state.components,
          action.id,
          (component) => ({ ...component, x: action.x, y: action.y }),
          state.canvasWidth,
          state.canvasHeight
        ),
        'move'
      );

    case 'moveMany': {
      if (!action.updates?.length) return state;
      const positions = new Map(action.updates.map((item) => [item.id, item]));
      const moved = state.components.map((component) => {
        const update = positions.get(component.id);
        if (!update) return component;
        return clampGeometry(
          { ...component, x: update.x, y: update.y },
          state.canvasWidth,
          state.canvasHeight
        );
      });
      return commitComponents(state, moved, 'move');
    }

    case 'resize':
      return commitComponents(
        state,
        updateById(
          state.components,
          action.id,
          (component) => ({
            ...component,
            width: action.width,
            height: action.height,
          }),
          state.canvasWidth,
          state.canvasHeight
        ),
        'resize'
      );

    case 'updateProps':
      return commitComponents(
        state,
        updateById(
          state.components,
          action.id,
          (component) => ({
            ...component,
            props: { ...component.props, ...action.patch },
          }),
          state.canvasWidth,
          state.canvasHeight
        ),
        'updateProps'
      );

    case 'updateGeometry':
      return commitComponents(
        state,
        updateById(
          state.components,
          action.id,
          (component) => ({ ...component, ...action.patch }),
          state.canvasWidth,
          state.canvasHeight
        ),
        'updateGeometry'
      );

    case 'delete':
      if (!state.components.some((component) => component.id === action.id)) {
        return state;
      }
      return commitComponents(
        state,
        state.components.filter((component) => component.id !== action.id),
        'delete'
      );

    case 'deleteMany': {
      const ids = new Set(action.ids ?? []);
      if (!ids.size || !state.components.some((component) => ids.has(component.id))) {
        return state;
      }
      return commitComponents(
        state,
        state.components.filter((component) => !ids.has(component.id)),
        'delete'
      );
    }

    case 'duplicate': {
      const index = state.components.findIndex((component) => component.id === action.id);
      if (index === -1) return state;
      const original = state.components[index];
      const props = { ...original.props };
      delete props.__groupId;
      const copy = clampGeometry(
        {
          ...original,
          id: action.newId,
          x: original.x + 20,
          y: original.y + 20,
          props,
        },
        state.canvasWidth,
        state.canvasHeight
      );
      const next = [...state.components];
      next.splice(index + 1, 0, copy);
      return commitComponents(state, next, 'duplicate');
    }

    case 'duplicateMany': {
      const idMap = new Map((action.items ?? []).map((item) => [item.sourceId, item.newId]));
      if (!idMap.size) return state;
      const groupMap = new Map();
      const next = [];
      for (const component of state.components) {
        next.push(component);
        if (idMap.has(component.id)) {
          const props = { ...component.props };
          if (props.__groupId) {
            if (!groupMap.has(props.__groupId)) {
              groupMap.set(props.__groupId, `g-${newId()}`);
            }
            props.__groupId = groupMap.get(props.__groupId);
          }
          next.push(
            clampGeometry(
              {
                ...component,
                id: idMap.get(component.id),
                x: component.x + 20,
                y: component.y + 20,
                props,
              },
              state.canvasWidth,
              state.canvasHeight
            )
          );
        }
      }
      return commitComponents(state, next, 'duplicate');
    }

    case 'patchProps': {
      if (!action.updates?.length) return state;
      const updates = new Map(action.updates.map((item) => [item.id, item]));
      let changed = false;
      const next = state.components.map((component) => {
        const update = updates.get(component.id);
        if (!update) return component;
        changed = true;
        const props = { ...component.props, ...(update.patch ?? {}) };
        for (const key of update.removeKeys ?? []) delete props[key];
        return { ...component, props };
      });
      if (!changed) return state;
      return commitComponents(state, next, 'patchProps');
    }

    case 'bringForward':
      return reorder(state, action.id, 1);

    case 'sendBackward':
      return reorder(state, action.id, -1);

    case 'clear':
      if (!state.components.length) return state;
      return commitComponents(state, [], 'clear');

    case 'setCanvas': {
      const canvasWidth = clampCanvasDimension(action.width, state.canvasWidth);
      const canvasHeight = clampCanvasDimension(action.height, state.canvasHeight);
      if (canvasWidth === state.canvasWidth && canvasHeight === state.canvasHeight) {
        return state;
      }
      const components = state.components.map((component) =>
        clampGeometry(component, canvasWidth, canvasHeight)
      );
      return commit(state, { components, canvasWidth, canvasHeight }, 'setCanvas');
    }

    case 'undo': {
      if (!state.past.length) return state;
      const previous = state.past[state.past.length - 1];
      return {
        past: state.past.slice(0, -1),
        components: previous.components,
        canvasWidth: previous.canvasWidth,
        canvasHeight: previous.canvasHeight,
        future: [snapshotOf(state), ...state.future],
        lastAction: null,
        lastAt: 0,
      };
    }

    case 'sync': {
      const canvasWidth = clampCanvasDimension(
        action.canvasWidth,
        DEFAULT_CANVAS_WIDTH
      );
      const canvasHeight = clampCanvasDimension(
        action.canvasHeight,
        DEFAULT_CANVAS_HEIGHT
      );
      const components = action.components.map((component) =>
        clampGeometry(component, canvasWidth, canvasHeight)
      );
      const next = { components, canvasWidth, canvasHeight };
      if (sameSnapshot(snapshotOf(state), next)) {
        return state;
      }
      return {
        past: [],
        components,
        canvasWidth,
        canvasHeight,
        future: [],
        lastAction: null,
        lastAt: 0,
      };
    }

    case 'redo': {
      if (!state.future.length) return state;
      const [next, ...rest] = state.future;
      return {
        past: [...state.past, snapshotOf(state)],
        components: next.components,
        canvasWidth: next.canvasWidth,
        canvasHeight: next.canvasHeight,
        future: rest,
        lastAction: null,
        lastAt: 0,
      };
    }

    default:
      return state;
  }
}

export function useDocumentHistory() {
  const [state, dispatch] = useReducer(reducer, initialState);

  const addComponent = useCallback((component) => {
    dispatch({ type: 'add', component });
  }, []);

  const addComponents = useCallback((components) => {
    dispatch({ type: 'addMany', components });
  }, []);

  const moveComponent = useCallback((id, x, y) => {
    dispatch({ type: 'move', id, x, y });
  }, []);

  const moveComponents = useCallback((updates) => {
    dispatch({ type: 'moveMany', updates });
  }, []);

  const resizeComponent = useCallback((id, width, height) => {
    dispatch({ type: 'resize', id, width, height });
  }, []);

  const updateProps = useCallback((id, patch) => {
    dispatch({ type: 'updateProps', id, patch });
  }, []);

  const updateGeometry = useCallback((id, patch) => {
    dispatch({ type: 'updateGeometry', id, patch });
  }, []);

  const deleteComponent = useCallback((id) => {
    dispatch({ type: 'delete', id });
  }, []);

  const deleteComponents = useCallback((ids) => {
    dispatch({ type: 'deleteMany', ids });
  }, []);

  const patchComponentProps = useCallback((updates) => {
    dispatch({ type: 'patchProps', updates });
  }, []);

  const syncDocument = useCallback((document) => {
    dispatch({ type: 'sync', ...document });
  }, []);

  const duplicateComponent = useCallback((id, explicitId) => {
    const copyId = explicitId || newId();
    dispatch({ type: 'duplicate', id, newId: copyId });
    return copyId;
  }, []);

  const duplicateComponents = useCallback((ids) => {
    const items = ids.map((sourceId) => ({ sourceId, newId: newId() }));
    dispatch({ type: 'duplicateMany', items });
    return items;
  }, []);

  const bringForward = useCallback((id) => {
    dispatch({ type: 'bringForward', id });
  }, []);

  const sendBackward = useCallback((id) => {
    dispatch({ type: 'sendBackward', id });
  }, []);

  const clear = useCallback(() => {
    dispatch({ type: 'clear' });
  }, []);

  const setCanvasSize = useCallback((width, height) => {
    dispatch({ type: 'setCanvas', width, height });
  }, []);

  const undo = useCallback(() => {
    dispatch({ type: 'undo' });
  }, []);

  const redo = useCallback(() => {
    dispatch({ type: 'redo' });
  }, []);

  return {
    components: state.components,
    canvasWidth: state.canvasWidth,
    canvasHeight: state.canvasHeight,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    addComponent,
    addComponents,
    moveComponent,
    moveComponents,
    resizeComponent,
    updateProps,
    updateGeometry,
    deleteComponent,
    deleteComponents,
    duplicateComponent,
    duplicateComponents,
    patchComponentProps,
    bringForward,
    sendBackward,
    clear,
    setCanvasSize,
    undo,
    redo,
    syncDocument,
  };
}
