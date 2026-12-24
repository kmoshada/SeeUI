import axios from 'axios';
import { TARGETS } from './constants';

const configuredBaseURL =
  import.meta.env.VITE_API_URL ??
  import.meta.env.REACT_APP_API_URL ??
  (import.meta.env.PROD ? '' : 'http://localhost:8000');

const baseURL = String(configuredBaseURL).replace(/\/+$/, '');

const api = axios.create({
  baseURL,
  timeout: 20000,
  headers: { 'Content-Type': 'application/json' },
});

export function describeApiError(err) {
  const detail = err?.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    return detail.map((item) => item?.msg || JSON.stringify(item)).join('; ');
  }
  return err?.message || 'Unknown error';
}

export async function generateCode(
  target,
  components,
  canvasWidth,
  canvasHeight,
  name
) {
  const payload = { target, components };
  if (Number.isFinite(canvasWidth)) payload.canvas_width = canvasWidth;
  if (Number.isFinite(canvasHeight)) payload.canvas_height = canvasHeight;
  if (name) payload.name = name;
  const { data } = await api.post('/api/generate', payload);
  return data;
}

export async function downloadProjectArchive({
  target,
  components,
  canvasWidth,
  canvasHeight,
  name,
}) {
  const payload = { target, components };
  if (Number.isFinite(canvasWidth)) payload.canvas_width = canvasWidth;
  if (Number.isFinite(canvasHeight)) payload.canvas_height = canvasHeight;
  if (name) payload.name = name;
  const response = await api.post('/api/generate/archive', payload, {
    responseType: 'blob',
  });
  const disposition = response.headers?.['content-disposition'] || '';
  const match = /filename="?([^";]+)"?/i.exec(disposition);
  return {
    blob: response.data,
    filename: match?.[1] || `seeui-${target}.zip`,
  };
}

export async function getTemplates() {
  const { data } = await api.get('/api/templates');
  return data;
}

export async function getTemplate(templateId) {
  const { data } = await api.get(`/api/templates/${encodeURIComponent(templateId)}`);
  return data;
}

export async function getWidgetCatalog() {
  const { data } = await api.get('/api/widgets');
  return data;
}

export async function listSessions() {
  const { data } = await api.get('/api/sessions');
  return data;
}

export async function getActiveSession() {
  const { data } = await api.get('/api/sessions/active');
  return data?.active ?? null;
}

export async function createSession(payload) {
  const { data } = await api.post('/api/sessions', payload);
  return data;
}

export async function getSession(sessionId) {
  const { data } = await api.get(`/api/sessions/${encodeURIComponent(sessionId)}`);
  return data;
}

export async function deleteSession(sessionId) {
  const { data } = await api.delete(`/api/sessions/${encodeURIComponent(sessionId)}`);
  return data;
}

export async function applySessionOperations(sessionId, operations, clientId) {
  const { data } = await api.post(
    `/api/sessions/${encodeURIComponent(sessionId)}/operations`,
    { operations, client_id: clientId }
  );
  return data;
}

export async function generateSessionCode(sessionId, target) {
  const { data } = await api.post(
    `/api/sessions/${encodeURIComponent(sessionId)}/generate`,
    { target: target ?? null }
  );
  return data;
}

export async function requestSessionReview(sessionId, message = '') {
  const { data } = await api.post(
    `/api/sessions/${encodeURIComponent(sessionId)}/review/request`,
    { message }
  );
  return data;
}

export async function approveSessionReview(sessionId, comment = '') {
  const { data } = await api.post(
    `/api/sessions/${encodeURIComponent(sessionId)}/review/approve`,
    { comment }
  );
  return data;
}

export async function rejectSessionReview(sessionId, comment = '') {
  const { data } = await api.post(
    `/api/sessions/${encodeURIComponent(sessionId)}/review/reject`,
    { comment }
  );
  return data;
}

export function sessionSocketUrl(sessionId) {
  const origin =
    baseURL ||
    (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:8000');
  const wsBase = origin.replace(/^http/i, 'ws');
  return `${wsBase}/ws/sessions/${encodeURIComponent(sessionId)}`;
}

// ---------- Persistent projects ----------

export async function listProjects() {
  const { data } = await api.get('/api/projects');
  return Array.isArray(data) ? data : [];
}

export async function saveProject(project) {
  const { data } = await api.post('/api/projects', project);
  return data;
}

export async function deleteProject(projectId) {
  const { data } = await api.delete(`/api/projects/${encodeURIComponent(projectId)}`);
  return data;
}

export async function listProjectVersions(projectId) {
  const { data } = await api.get(`/api/projects/${encodeURIComponent(projectId)}/versions`);
  return Array.isArray(data) ? data : [];
}

export async function getProjectVersion(projectId, version) {
  const { data } = await api.get(
    `/api/projects/${encodeURIComponent(projectId)}/versions/${encodeURIComponent(version)}`
  );
  return data;
}

export async function restoreProjectVersion(projectId, version) {
  const { data } = await api.post(
    `/api/projects/${encodeURIComponent(projectId)}/versions/${encodeURIComponent(version)}/restore`
  );
  return data;
}

export async function createProjectShare(projectId) {
  const { data } = await api.post(
    `/api/projects/${encodeURIComponent(projectId)}/share`
  );
  return data;
}

export async function getSharedProject(shareId) {
  const { data } = await api.get(`/api/projects/shares/${encodeURIComponent(shareId)}`);
  return data;
}

export function projectPayload(design) {
  const target = TARGETS.some((item) => item.id === design.target)
    ? design.target
    : 'kivy';
  return {
    id: design.id,
    name: String(design.name || 'Untitled design').trim() || 'Untitled design',
    target,
    canvas_width: design.canvasWidth,
    canvas_height: design.canvasHeight,
    components: design.components || [],
  };
}

export { baseURL };
