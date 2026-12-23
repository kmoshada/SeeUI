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

export const STORAGE_KEY = 'seeui.projects.v1';
const LEGACY_STORAGE_KEY = 'ui-maker.projects.v1';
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
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : undefined;
  return { ...(id ? { id } : {}), name, target, canvasWidth, canvasHeight, components };
}

export function serializeDesign(design) {
  return {
    version: 1,
    ...(design.id ? { id: design.id } : {}),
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

function readProjectsJson() {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  const current = window.localStorage.getItem(STORAGE_KEY);
  if (current !== null) return current;
  const legacy = window.localStorage.getItem(LEGACY_STORAGE_KEY);
  if (legacy !== null) {
    window.localStorage.setItem(STORAGE_KEY, legacy);
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
  }
  return legacy;
}

export function readStoredProjects() {
  const raw = readProjectsJson();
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

export function upsertStoredProject(saved) {
  if (!saved || typeof saved !== 'object' || !saved.id) return null;
  const projects = readStoredProjects();
  const normalized = {
    ...saved,
    canvasWidth: saved.canvasWidth ?? saved.canvas_width ?? DEFAULT_CANVAS_WIDTH,
    canvasHeight: saved.canvasHeight ?? saved.canvas_height ?? DEFAULT_CANVAS_HEIGHT,
    components: Array.isArray(saved.components) ? saved.components : [],
    updatedAt: saved.updatedAt ?? saved.updated_at ?? new Date().toISOString(),
  };
  writeStoredProjects([
    normalized,
    ...projects.filter((item) => item.id !== normalized.id),
  ]);
  return normalized;
}

export function mergeStoredProjects(serverProjects) {
  if (!Array.isArray(serverProjects) || !serverProjects.length) {
    return readStoredProjects();
  }
  const merged = new Map();
  for (const item of readStoredProjects()) merged.set(item.id, item);
  for (const item of serverProjects) {
    if (!item || typeof item !== 'object' || !item.id) continue;
    const local = merged.get(item.id);
    const normalized = {
      id: item.id,
      name: item.name || 'Untitled design',
      target: TARGETS.some((target) => target.id === item.target) ? item.target : 'kivy',
      canvasWidth: item.canvasWidth ?? item.canvas_width ?? DEFAULT_CANVAS_WIDTH,
      canvasHeight: item.canvasHeight ?? item.canvas_height ?? DEFAULT_CANVAS_HEIGHT,
      components: Array.isArray(item.components) ? item.components : [],
      updatedAt: item.updatedAt ?? item.updated_at ?? '',
    };
    const localTime = String(local?.updatedAt || '');
    if (!local || localTime <= String(normalized.updatedAt)) merged.set(item.id, normalized);
  }
  const next = Array.from(merged.values()).sort((a, b) =>
    String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''))
  );
  writeStoredProjects(next);
  return next;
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
