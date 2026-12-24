import { vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import App from './App';
import {
  applySessionOperations,
  approveSessionReview,
  createProjectShare,
  generateCode,
  getActiveSession,
  getSession,
  getTemplate,
  getTemplates,
  listProjects,
  rejectSessionReview,
  saveProject,
  sessionSocketUrl,
} from './lib/api';

vi.mock('./lib/api', () => ({
  baseURL: 'http://localhost:8000',
  describeApiError: vi.fn((err) => err?.message || 'Unknown error'),
  generateCode: vi.fn(),
  downloadProjectArchive: vi.fn(),
  getTemplates: vi.fn(),
  getTemplate: vi.fn(),
  generateSessionCode: vi.fn(),
  getWidgetCatalog: vi.fn(),
  listSessions: vi.fn(),
  getActiveSession: vi.fn(),
  createSession: vi.fn(),
  getSession: vi.fn(),
  deleteSession: vi.fn(),
  applySessionOperations: vi.fn(),
  requestSessionReview: vi.fn(),
  approveSessionReview: vi.fn(),
  rejectSessionReview: vi.fn(),
  sessionSocketUrl: vi.fn(),
  listProjects: vi.fn(),
  saveProject: vi.fn(),
  deleteProject: vi.fn(),
  listProjectVersions: vi.fn(),
  getProjectVersion: vi.fn(),
  restoreProjectVersion: vi.fn(),
  createProjectShare: vi.fn(),
  getSharedProject: vi.fn(),
}));

class MockWebSocket {
  static instances = [];

  constructor(url) {
    this.url = url;
    this.readyState = 0;
    this.sent = [];
    MockWebSocket.instances.push(this);
  }

  send(data) {
    this.sent.push(JSON.parse(data));
  }

  close() {
    this.readyState = 3;
  }

  open() {
    this.readyState = 1;
    if (this.onopen) this.onopen();
  }

  message(payload) {
    if (this.onmessage) this.onmessage({ data: JSON.stringify(payload) });
  }

  serverClose(code = 1006) {
    this.readyState = 3;
    if (this.onclose) this.onclose({ code });
  }
}

const button = {
  id: 'c1',
  type: 'Button',
  x: 24,
  y: 32,
  width: 140,
  height: 48,
  props: {
    label: 'Pay now',
    background: '#8a2be2',
    color: '#ffffff',
    fontSize: 16,
    borderRadius: 8,
  },
};

const baseSession = {
  id: 'abc123',
  name: 'Checkout flow',
  target: 'react',
  canvas_width: 390,
  canvas_height: 844,
  components: [button],
  revision: 3,
  status: 'pending_review',
  review_message: 'Please review the checkout screen.',
  review_comment: '',
  review_requested_at: '2026-12-16T10:00:00Z',
  review_decided_at: null,
  approved_revision: null,
  approved_files: null,
  created_at: '2026-12-16T09:59:00Z',
  updated_at: '2026-12-16T10:00:00Z',
  live_url: 'http://localhost:3000/?session=abc123',
};

const originalWebSocket = global.WebSocket;

beforeEach(() => {
  vi.clearAllMocks();
  MockWebSocket.instances = [];
  global.WebSocket = MockWebSocket;
  sessionSocketUrl.mockReturnValue('ws://localhost:8000/ws/sessions/abc123');
  getActiveSession.mockResolvedValue(null);
  getSession.mockResolvedValue(baseSession);
  applySessionOperations.mockResolvedValue(baseSession);
  approveSessionReview.mockResolvedValue(baseSession);
  rejectSessionReview.mockResolvedValue(baseSession);
  listProjects.mockResolvedValue([]);
  saveProject.mockResolvedValue({ status: 'saved', id: 'saved', version: 1 });
  createProjectShare.mockResolvedValue({
    share_id: 'share-1',
    share_url: 'http://localhost:3000/?project=share-1',
  });
  window.history.pushState({}, '', '/');
  window.localStorage.clear();
  window.sessionStorage.clear();
});

afterEach(() => {
  global.WebSocket = originalWebSocket;
  window.history.pushState({}, '', '/');
});

test('renders the SeeUI editor', () => {
  render(<App />);
  expect(screen.getByRole('heading', { name: /seeui/i })).toBeInTheDocument();
  expect(screen.getByText(/empty canvas/i)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /generate kivy/i })).toBeInTheDocument();
  expect(screen.queryByRole('status', { name: /live session status/i })).not.toBeInTheDocument();
});

test('resizes the standalone canvas to custom dimensions and presets', () => {
  render(<App />);

  fireEvent.change(screen.getByLabelText('Canvas width'), { target: { value: '1280' } });
  fireEvent.change(screen.getByLabelText('Canvas height'), { target: { value: '720' } });
  fireEvent.click(screen.getByRole('button', { name: /^apply$/i }));

  expect(screen.getByText('1280 × 720')).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText('Canvas presets'), {
    target: { value: 'desktop' },
  });
  expect(screen.getByText('1440 × 900')).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText('Canvas width'), { target: { value: '50' } });
  fireEvent.click(screen.getByRole('button', { name: /^apply$/i }));
  expect(screen.getByText('100 × 900')).toBeInTheDocument();
});

test('sends canvas size changes as live session operations', async () => {
  window.history.pushState({}, '', '/?session=abc123');
  render(<App />);
  await waitFor(() => expect(screen.getByText('Checkout flow')).toBeInTheDocument());

  const resizedSession = {
    ...baseSession,
    revision: 4,
    canvas_width: 800,
    canvas_height: 600,
    components: [{ ...button, x: 24, y: 32 }],
  };
  applySessionOperations.mockResolvedValue(resizedSession);

  fireEvent.change(screen.getByLabelText('Canvas width'), { target: { value: '800' } });
  fireEvent.change(screen.getByLabelText('Canvas height'), { target: { value: '600' } });
  fireEvent.click(screen.getByRole('button', { name: /^apply$/i }));

  await waitFor(() => expect(applySessionOperations).toHaveBeenCalled());
  const [sessionId, operations] = applySessionOperations.mock.calls[0];
  expect(sessionId).toBe('abc123');
  expect(operations).toEqual([{ op: 'set_canvas', width: 800, height: 600 }]);
  await waitFor(() => expect(screen.getByText('800 × 600')).toBeInTheDocument());
});

test('applies incoming canvas size changes and clamps widgets', async () => {
  window.history.pushState({}, '', '/?session=abc123');
  render(<App />);
  await waitFor(() => expect(screen.getByText('Checkout flow')).toBeInTheDocument());

  const largeWidget = {
    ...button,
    x: 340,
    y: 400,
    width: 600,
    height: 300,
  };
  act(() => {
    MockWebSocket.instances[0].open();
    MockWebSocket.instances[0].message({
      type: 'session',
      event: 'operation',
      actor: 'agent',
      session: {
        ...baseSession,
        revision: 5,
        canvas_width: 320,
        canvas_height: 480,
        components: [largeWidget],
      },
    });
  });

  await waitFor(() => expect(screen.getByText('320 × 480')).toBeInTheDocument());
  expect(screen.getByLabelText('Canvas width')).toHaveValue(320);
  expect(screen.getByLabelText('Canvas height')).toHaveValue(480);
});

test('loads a live session, shows the review banner, and approves it', async () => {
  window.history.pushState({}, '', '/?session=abc123');
  render(<App />);

  await waitFor(() => expect(screen.getByText('Checkout flow')).toBeInTheDocument());
  expect(getSession).toHaveBeenCalledWith('abc123');
  expect(MockWebSocket.instances).toHaveLength(1);
  expect(MockWebSocket.instances[0].url).toBe('ws://localhost:8000/ws/sessions/abc123');
  expect(screen.getByText('Please review the checkout screen.')).toBeInTheDocument();
  expect(screen.getByText('Pay now')).toBeInTheDocument();

  act(() => {
    MockWebSocket.instances[0].open();
    MockWebSocket.instances[0].message({ type: 'presence', viewers: 2 });
  });
  expect(screen.getByText('2 viewers')).toBeInTheDocument();
  expect(screen.getByText('Live')).toBeInTheDocument();

  const approved = {
    ...baseSession,
    revision: 4,
    status: 'approved',
    review_comment: 'Looks great',
    review_decided_at: '2026-12-16T10:05:00Z',
    approved_revision: 4,
    approved_files: { 'App.jsx': 'export default function App() { return null; }' },
  };
  approveSessionReview.mockResolvedValue(approved);

  fireEvent.click(screen.getByRole('button', { name: /^approve$/i }));

  await waitFor(() =>
    expect(approveSessionReview).toHaveBeenCalledWith('abc123', '')
  );
  const reviewRegion = screen.getByRole('region', { name: /design review/i });
  await waitFor(() =>
    expect(within(reviewRegion).getByText(/revision 4 is locked in/i)).toBeInTheDocument()
  );
  expect(within(reviewRegion).getByText(/App\.jsx ready for the agent/i)).toBeInTheDocument();

  fireEvent.click(screen.getByRole('tab', { name: /^code$/i }));
  await waitFor(() => expect(screen.getByRole('tab', { name: 'App.jsx' })).toBeInTheDocument());
  expect(screen.getByText(/export default function App\(\)/)).toBeInTheDocument();
});

test('requires a comment before requesting changes and sends the rejection', async () => {
  window.history.pushState({}, '', '/?session=abc123');
  render(<App />);

  await waitFor(() => expect(screen.getByText('Checkout flow')).toBeInTheDocument());

  const rejectButton = screen.getByRole('button', { name: /request changes/i });
  fireEvent.click(rejectButton);
  expect(rejectSessionReview).not.toHaveBeenCalled();
  expect(
    await screen.findByText(/add a comment describing the changes you want/i)
  ).toBeInTheDocument();

  const rejected = {
    ...baseSession,
    revision: 4,
    status: 'rejected',
    review_comment: 'Make the button blue',
    review_decided_at: '2026-12-16T10:06:00Z',
  };
  rejectSessionReview.mockResolvedValue(rejected);

  fireEvent.change(screen.getByLabelText(/review comment/i), {
    target: { value: 'Make the button blue' },
  });
  fireEvent.click(rejectButton);

  await waitFor(() =>
    expect(rejectSessionReview).toHaveBeenCalledWith('abc123', 'Make the button blue')
  );
  const reviewRegion = screen.getByRole('region', { name: /design review/i });
  await waitFor(() =>
    expect(within(reviewRegion).getByText(/changes requested/i)).toBeInTheDocument()
  );
  expect(
    within(reviewRegion).getByText(/“Make the button blue”/)
  ).toBeInTheDocument();
});

test('sends local edits as session operations and reconciles the response', async () => {
  window.history.pushState({}, '', '/?session=abc123');
  render(<App />);
  await waitFor(() => expect(screen.getByText('Checkout flow')).toBeInTheDocument());

  applySessionOperations.mockImplementation(async (_sessionId, operations) => {
    const added = operations
      .filter((operation) => operation.op === 'add')
      .map((operation) => operation.component);
    return {
      ...baseSession,
      revision: 4,
      status: 'draft',
      components: [...baseSession.components, ...added],
      review_message: '',
      review_requested_at: null,
    };
  });

  fireEvent.click(screen.getByRole('button', { name: 'Add Button' }));

  await waitFor(() => expect(applySessionOperations).toHaveBeenCalled());
  const [sessionId, operations, clientId] = applySessionOperations.mock.calls[0];
  expect(sessionId).toBe('abc123');
  expect(clientId).toEqual(expect.any(String));
  expect(operations[0]).toMatchObject({ op: 'add', component: { type: 'Button' } });
  await waitFor(() => expect(screen.getByText('2 widgets')).toBeInTheDocument());
});

test('auto-attaches to an active live session when opened in standalone mode', async () => {
  const fresh = new Date().toISOString();
  getActiveSession.mockResolvedValue({
    session_id: 'abc123',
    name: 'Checkout flow',
    live_url: 'http://localhost:3000/?session=abc123',
    opened_at: fresh,
    updated_at: fresh,
    revision: 3,
    status: 'pending_review',
    viewers: 0,
  });
  render(<App />);

  await waitFor(() => expect(getSession).toHaveBeenCalledWith('abc123'));
  expect(await screen.findByText('Checkout flow')).toBeInTheDocument();
  expect(screen.getByText('Pay now')).toBeInTheDocument();
  expect(window.location.search).toBe('?session=abc123');
  await waitFor(() =>
    expect(MockWebSocket.instances[0].url).toBe('ws://localhost:8000/ws/sessions/abc123')
  );
});

test('ignores stale active sessions when opened in standalone mode', async () => {
  const old = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  getActiveSession.mockResolvedValue({
    session_id: 'old-session',
    name: 'Old design',
    live_url: 'http://localhost:3000/?session=old-session',
    opened_at: old,
    updated_at: old,
    revision: 2,
    status: 'draft',
    viewers: 0,
  });
  render(<App />);

  await waitFor(() => expect(getActiveSession).toHaveBeenCalled());
  await act(async () => {});
  expect(window.location.search).toBe('');
  expect(screen.queryByRole('status', { name: /live session status/i })).not.toBeInTheDocument();
  expect(getSession).not.toHaveBeenCalled();
});

test('applies incoming agent edits over the WebSocket', async () => {
  window.history.pushState({}, '', '/?session=abc123');
  render(<App />);
  await waitFor(() => expect(screen.getByText('Checkout flow')).toBeInTheDocument());

  const agentSession = {
    ...baseSession,
    revision: 5,
    status: 'draft',
    review_message: '',
    review_requested_at: null,
    components: [
      ...baseSession.components,
      {
        id: 'c2',
        type: 'Label',
        x: 40,
        y: 140,
        width: 160,
        height: 32,
        props: { text: 'Agent added this', color: '#e0e0e0', fontSize: 16 },
      },
    ],
  };

  act(() => {
    MockWebSocket.instances[0].open();
    MockWebSocket.instances[0].message({
      type: 'session',
      event: 'operation',
      actor: 'agent',
      session: agentSession,
    });
  });

  await waitFor(() => expect(screen.getByText('Agent added this')).toBeInTheDocument());
  expect(screen.getByText(/agent editing/i)).toBeInTheDocument();
  expect(screen.getByText('rev 5')).toBeInTheDocument();
  expect(screen.queryByRole('region', { name: /design review/i })).not.toBeInTheDocument();
});


test('reconciles an agent snapshot that arrives during a pending local edit', async () => {
  window.history.pushState({}, '', '/?session=abc123');
  render(<App />);
  await waitFor(() => expect(screen.getByText('Checkout flow')).toBeInTheDocument());

  let resolveOperation;
  applySessionOperations.mockImplementation(
    () =>
      new Promise((resolve) => {
        resolveOperation = resolve;
      })
  );

  fireEvent.click(screen.getByRole('button', { name: 'Add Button' }));
  await waitFor(() => expect(applySessionOperations).toHaveBeenCalled());

  const agentSession = {
    ...baseSession,
    revision: 5,
    status: 'draft',
    review_message: '',
    review_requested_at: null,
    components: [
      ...baseSession.components,
      {
        id: 'agent-label',
        type: 'Label',
        x: 40,
        y: 140,
        width: 200,
        height: 32,
        props: { text: 'Agent edit landed', color: '#e0e0e0', fontSize: 16 },
      },
    ],
  };

  act(() => {
    MockWebSocket.instances[0].open();
    MockWebSocket.instances[0].message({
      type: 'session',
      event: 'operation',
      actor: 'agent',
      session: agentSession,
    });
  });

  expect(screen.queryByText('Agent edit landed')).not.toBeInTheDocument();

  await act(async () => {
    resolveOperation({
      ...baseSession,
      revision: 4,
      status: 'draft',
      review_message: '',
      review_requested_at: null,
      components: [
        ...baseSession.components,
        {
          id: 'local-button',
          type: 'Button',
          x: 100,
          y: 100,
          width: 120,
          height: 44,
          props: { label: 'Local button' },
        },
      ],
    });
    await Promise.resolve();
  });

  await waitFor(() => expect(screen.getByText('Agent edit landed')).toBeInTheDocument());
  expect(screen.getByText('rev 5')).toBeInTheDocument();
  expect(screen.queryByText('Local button')).not.toBeInTheDocument();
});

test('sends custom canvas dimensions to standalone generation', async () => {
  generateCode.mockResolvedValue({ files: { 'main.py': 'print("ok")' } });
  render(<App />);

  fireEvent.change(screen.getByLabelText('Canvas width'), { target: { value: '1280' } });
  fireEvent.change(screen.getByLabelText('Canvas height'), { target: { value: '720' } });
  fireEvent.click(screen.getByRole('button', { name: /^apply$/i }));

  fireEvent.click(screen.getByRole('button', { name: /generate kivy/i }));
  await waitFor(() => expect(generateCode).toHaveBeenCalled());
  expect(generateCode).toHaveBeenCalledWith(
    'kivy',
    [],
    1280,
    720,
    'Untitled design'
  );
});

test('loads a starter template from the templates modal', async () => {
  getTemplates.mockResolvedValue({
    templates: [
      {
        id: 'login',
        name: 'Login screen',
        description: 'A mobile sign-in form.',
        category: 'mobile',
        canvas_width: 390,
        canvas_height: 844,
        component_count: 2,
      },
    ],
  });
  getTemplate.mockResolvedValue({
    id: 'login',
    name: 'Login screen',
    description: 'A mobile sign-in form.',
    canvas_width: 390,
    canvas_height: 844,
    components: [
      {
        id: 'login-title',
        type: 'Label',
        x: 80,
        y: 230,
        width: 230,
        height: 40,
        props: { text: 'Welcome back', color: '#ffffff', fontSize: 28 },
      },
      {
        id: 'login-submit',
        type: 'Button',
        x: 32,
        y: 524,
        width: 326,
        height: 52,
        props: { label: 'Sign in' },
      },
    ],
  });
  render(<App />);

  fireEvent.click(screen.getByRole('button', { name: /^templates$/i }));
  const useButton = await screen.findByRole('button', {
    name: /use login screen template/i,
  });
  fireEvent.click(useButton);

  await waitFor(() => expect(screen.getByText('Welcome back')).toBeInTheDocument());
  expect(screen.getByText('Sign in')).toBeInTheDocument();
  expect(screen.getByText('2 widgets')).toBeInTheDocument();
  expect(screen.queryByRole('dialog', { name: /templates/i })).not.toBeInTheDocument();
});

test('saves and reloads a design from localStorage via the projects modal', async () => {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: 'Add Button' }));
  expect(screen.getByText('1 widget')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: /^projects$/i }));
  fireEvent.change(screen.getByLabelText('Project name'), {
    target: { value: 'Checkout screen' },
  });
  fireEvent.click(screen.getByRole('button', { name: /save project/i }));
  expect(await screen.findByRole('button', { name: /load checkout screen/i })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: /close projects/i }));
  fireEvent.click(screen.getByRole('button', { name: /^clear$/i }));
  expect(screen.getByText('0 widgets')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: /^projects$/i }));
  fireEvent.click(screen.getByRole('button', { name: /load checkout screen/i }));
  await waitFor(() => expect(screen.getByText('1 widget')).toBeInTheDocument());
  expect(screen.getByRole('button', { name: 'Add Button' })).toBeInTheDocument();
});

test('multi-selects layers, groups and ungroups widgets, and aligns selection', async () => {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: 'Add Button' }));
  fireEvent.click(screen.getByRole('button', { name: 'Add Label' }));

  fireEvent.click(screen.getByRole('tab', { name: /layers/i }));
  fireEvent.click(screen.getByRole('button', { name: 'Select Button layer' }));
  fireEvent.click(screen.getByRole('button', { name: 'Select Label layer' }), {
    shiftKey: true,
  });

  expect(screen.getByRole('heading', { name: 'Multi-selection' })).toBeInTheDocument();
  expect(screen.getByText('2 selected')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: /align left/i }));
  fireEvent.click(screen.getByRole('button', { name: /^group selection$/i }));
  expect(screen.getByText('2 layers')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /^ungroup$/i })).toBeEnabled();

  fireEvent.click(screen.getByRole('button', { name: /^ungroup$/i }));
  expect(screen.queryByText('2 layers')).not.toBeInTheDocument();
});

test('saves projects to the server and creates share links', async () => {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: 'Add Button' }));
  fireEvent.click(screen.getByRole('button', { name: /^projects$/i }));
  fireEvent.change(screen.getByLabelText('Project name'), {
    target: { value: 'Server project' },
  });
  fireEvent.click(screen.getByRole('button', { name: /save project/i }));

  await waitFor(() =>
    expect(saveProject).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Server project',
        target: 'kivy',
        canvas_width: 390,
        canvas_height: 844,
      })
    )
  );
  expect(saveProject.mock.calls[0][0].components).toHaveLength(1);

  fireEvent.click(await screen.findByRole('button', { name: /share server project/i }));
  await waitFor(() => expect(createProjectShare).toHaveBeenCalled());
  expect(await screen.findByRole('link', { name: /open share link/i })).toHaveAttribute(
    'href',
    'http://localhost:3000/?project=share-1'
  );
});

test('toggles preview mode and grid snapping', () => {
  render(<App />);
  const snapToggle = screen.getByLabelText('Snap to grid');
  expect(snapToggle).toBeChecked();
  fireEvent.click(snapToggle);
  expect(snapToggle).not.toBeChecked();

  fireEvent.click(screen.getByRole('button', { name: /^preview$/i }));
  expect(screen.queryByRole('button', { name: 'Add Button' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: /exit preview/i })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: /exit preview/i }));
  expect(screen.getByRole('button', { name: 'Add Button' })).toBeInTheDocument();
});

test('offers the expanded widget library including website widgets', () => {
  render(<App />);
  for (const type of [
    'AppBar',
    'TextArea',
    'RadioButton',
    'SearchBar',
    'Badge',
    'Link',
    'Alert',
    'Circle',
  ]) {
    expect(screen.getByRole('button', { name: `Add ${type}` })).toBeInTheDocument();
  }
  fireEvent.click(screen.getByRole('button', { name: 'Add Badge' }));
  expect(screen.getByText('1 widget')).toBeInTheDocument();
  expect(screen.getByText('Badge', { selector: '.type-badge' })).toBeInTheDocument();
});

test('zooms the canvas and exposes layers and alignment controls', () => {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
  expect(screen.getByText('110%')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Reset zoom' }));
  expect(screen.getByText('100%')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Add Button' }));
  fireEvent.click(screen.getByRole('tab', { name: /layers/i }));
  expect(screen.getByRole('heading', { name: 'Layers' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Select Button layer' })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Align right' }));
  expect(screen.getByLabelText('X')).toHaveValue(250);
});

test('toggles left and right sidebars hidden and visible', () => {
  render(<App />);
  expect(screen.getByRole('button', { name: 'Add Button' })).toBeInTheDocument();
  expect(screen.getByRole('tab', { name: /properties/i })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Hide left sidebar' }));
  expect(screen.queryByRole('button', { name: 'Add Button' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Show left sidebar' }));
  expect(screen.getByRole('button', { name: 'Add Button' })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Hide right sidebar' }));
  expect(screen.queryByRole('tab', { name: /properties/i })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Show right sidebar' }));
  expect(screen.getByRole('tab', { name: /properties/i })).toBeInTheDocument();
});
