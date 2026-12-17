import {
  COMPONENT_DEFAULTS,
  DEFAULT_CANVAS_HEIGHT,
  DEFAULT_CANVAS_WIDTH,
  TARGETS,
  clampCanvasSize,
  clampComponentGeometry,
} from './constants';
import { downloadText } from './download';
import { newId } from './utils';

export const STORAGE_KEY = 'ui-maker.projects.v1';
const TARGET_IDS = new Set(TARGETS.map((target) => target.id));

function safeParse(value, fallback) {
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

export function normalizeDesign(raw) {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Design file must contain a JSON object.');
  }
  const rawWidth = raw.canvas_width ?? raw.canvasWidth ?? DEFAULT_CANVAS_WIDTH;
  const rawHeight = raw.canvas_height ?? raw.canvasHeight ?? DEFAULT_CANVAS_HEIGHT;
  const [canvasWidth, canvasHeight] = clampCanvasSize(rawWidth, rawHeight);
  const target = TARGET_IDS.has(raw.target) ? raw.target : 'kivy';
  const name =
    typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : 'Untitled design';
  if (!Array.isArray(raw.components)) {
    throw new Error('Design file is missing a components array.');
  }
  const seen = new Set();
  const components = [];
  raw.components.forEach((item, index) => {
    if (!item || typeof item !== 'object') {
      throw new Error(`Component ${index + 1} must be an object.`);
    }
    const defaults = COMPONENT_DEFAULTS[item.type];
    if (!defaults) {
      throw new Error(`Unknown widget type at component ${index + 1}: ${item.type}`);
    }
    let id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : newId();
    while (seen.has(id)) id = newId();
    seen.add(id);
    const candidate = {
      id,
      type: item.type,
      x: Number(item.x) || 0,
      y: Number(item.y) || 0,
      width: Number(item.width) || defaults.width,
      height: Number(item.height) || defaults.height,
      props: {
        ...defaults.props,
        ...(item.props && typeof item.props === 'object' ? item.props : {}),
      },
    };
    components.push(clampComponentGeometry(candidate, canvasWidth, canvasHeight));
  });
  return { name, target, canvasWidth, canvasHeight, components };
}

export function serializeDesign(design) {
  return {
    version: 1,
    name: design.name || 'Untitled design',
    target: design.target || 'kivy',
    canvas_width: design.canvasWidth,
    canvas_height: design.canvasHeight,
    components: design.components || [],
  };
}

export function parseDesignJson(text) {
  return normalizeDesign(safeParse(text, null));
}

export function readStoredProjects() {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  const raw = window.localStorage.getItem(STORAGE_KEY);
  const parsed = safeParse(raw || '[]', []);
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter((item) => item && typeof item === 'object' && Array.isArray(item.components))
    .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
}

function writeStoredProjects(projects) {
  if (typeof window === 'undefined' || !window.localStorage) return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
}

export function saveStoredProject(design) {
  const projects = readStoredProjects();
  const id = design.id && typeof design.id === 'string' ? design.id : `p-${newId()}`;
  const saved = {
    id,
    name: (design.name || 'Untitled design').trim() || 'Untitled design',
    target: design.target || 'kivy',
    canvasWidth: design.canvasWidth,
    canvasHeight: design.canvasHeight,
    components: design.components || [],
    updatedAt: new Date().toISOString(),
  };
  const next = [saved, ...projects.filter((item) => item.id !== id)];
  writeStoredProjects(next);
  return saved;
}

export function deleteStoredProject(id) {
  writeStoredProjects(readStoredProjects().filter((item) => item.id !== id));
}

export function exportDesignJson(design) {
  const payload = serializeDesign(design);
  downloadText(
    `${String(payload.name).replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'ui-design'}.json`,
    JSON.stringify(payload, null, 2),
    'application/json;charset=utf-8'
  );
}
