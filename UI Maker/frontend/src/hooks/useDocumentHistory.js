import { useCallback, useReducer } from 'react';
import { CANVAS_HEIGHT, CANVAS_WIDTH, MIN_SIZE } from '../lib/constants';
import { clamp, newId } from '../lib/utils';

const HISTORY_LIMIT = 60;
const COALESCE_MS = 600;
const COALESCED_ACTIONS = new Set(['updateProps', 'updateGeometry']);

const initialState = {
  past: [],
  components: [],
  future: [],
  lastAction: null,
  lastAt: 0,
};

function sameComponents(a, b) {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  return JSON.stringify(a) === JSON.stringify(b);
}

function clampGeometry(component) {
  const width = clamp(component.width, MIN_SIZE, CANVAS_WIDTH);
  const height = clamp(component.height, MIN_SIZE, CANVAS_HEIGHT);
  return {
    ...component,
    width,
    height,
    x: clamp(component.x, 0, CANVAS_WIDTH - width),
    y: clamp(component.y, 0, CANVAS_HEIGHT - height),
  };
}

function commit(state, components, actionType) {
  const now = Date.now();
  const coalesce =
    COALESCED_ACTIONS.has(actionType) &&
    state.lastAction === actionType &&
    now - state.lastAt < COALESCE_MS;

  return {
    past: coalesce
      ? state.past
      : [...state.past.slice(-(HISTORY_LIMIT - 1)), state.components],
    components,
    future: [],
    lastAction: actionType,
    lastAt: now,
  };
}

function updateById(components, id, updater) {
  return components.map((component) =>
    component.id === id ? clampGeometry(updater(component)) : component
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
  return commit(state, next, direction > 0 ? 'bringForward' : 'sendBackward');
}

function reducer(state, action) {
  switch (action.type) {
    case 'add':
      return commit(state, [...state.components, clampGeometry(action.component)], 'add');

    case 'move':
      return commit(
        state,
        updateById(state.components, action.id, (component) => ({
          ...component,
          x: action.x,
          y: action.y,
        })),
        'move'
      );

    case 'resize':
      return commit(
        state,
        updateById(state.components, action.id, (component) => ({
          ...component,
          width: action.width,
          height: action.height,
        })),
        'resize'
      );

    case 'updateProps':
      return commit(
        state,
        updateById(state.components, action.id, (component) => ({
          ...component,
          props: { ...component.props, ...action.patch },
        })),
        'updateProps'
      );

    case 'updateGeometry':
      return commit(
        state,
        updateById(state.components, action.id, (component) => ({
          ...component,
          ...action.patch,
        })),
        'updateGeometry'
      );

    case 'delete':
      if (!state.components.some((component) => component.id === action.id)) {
        return state;
      }
      return commit(
        state,
        state.components.filter((component) => component.id !== action.id),
        'delete'
      );

    case 'duplicate': {
      const index = state.components.findIndex((component) => component.id === action.id);
      if (index === -1) return state;
      const original = state.components[index];
      const copy = clampGeometry({
        ...original,
        id: action.newId,
        x: original.x + 20,
        y: original.y + 20,
        props: { ...original.props },
      });
      const next = [...state.components];
      next.splice(index + 1, 0, copy);
      return commit(state, next, 'duplicate');
    }

    case 'bringForward':
      return reorder(state, action.id, 1);

    case 'sendBackward':
      return reorder(state, action.id, -1);

    case 'clear':
      if (!state.components.length) return state;
      return commit(state, [], 'clear');

    case 'undo': {
      if (!state.past.length) return state;
      const previous = state.past[state.past.length - 1];
      return {
        past: state.past.slice(0, -1),
        components: previous,
        future: [state.components, ...state.future],
        lastAction: null,
        lastAt: 0,
      };
    }

    case 'sync': {
      const next = action.components.map(clampGeometry);
      if (sameComponents(next, state.components)) {
        return state;
      }
      return {
        past: [],
        components: next,
        future: [],
        lastAction: null,
        lastAt: 0,
      };
    }

    case 'redo': {
      if (!state.future.length) return state;
      const [next, ...rest] = state.future;
      return {
        past: [...state.past, state.components],
        components: next,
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

  const moveComponent = useCallback((id, x, y) => {
    dispatch({ type: 'move', id, x, y });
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

  const syncComponents = useCallback((components) => {
    dispatch({ type: 'sync', components });
  }, []);

  const duplicateComponent = useCallback((id, explicitId) => {
    const copyId = explicitId || newId();
    dispatch({ type: 'duplicate', id, newId: copyId });
    return copyId;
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

  const undo = useCallback(() => {
    dispatch({ type: 'undo' });
  }, []);

  const redo = useCallback(() => {
    dispatch({ type: 'redo' });
  }, []);

  return {
    components: state.components,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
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
    undo,
    redo,
    syncComponents,
  };
}
