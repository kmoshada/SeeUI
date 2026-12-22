import axios from 'axios';

const baseURL = (process.env.REACT_APP_API_URL || 'http://localhost:8000').replace(/\/+$/, '');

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
    filename: match?.[1] || `ui-maker-${target}.zip`,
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
  const wsBase = baseURL.replace(/^http/i, 'ws');
  return `${wsBase}/ws/sessions/${encodeURIComponent(sessionId)}`;
}

export { baseURL };
