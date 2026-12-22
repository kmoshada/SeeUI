import { clamp, newId } from './utils';

export const DEFAULT_CANVAS_WIDTH = 390;
export const DEFAULT_CANVAS_HEIGHT = 844;
export const MIN_CANVAS_SIZE = 100;
export const MAX_CANVAS_SIZE = 10000;
export const MIN_SIZE = 24;
export const SNAP_GRID = 8;
export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 2;

export const CANVAS_PRESETS = [
  { id: 'mobile_portrait', label: 'Mobile portrait', width: 390, height: 844 },
  { id: 'mobile_landscape', label: 'Mobile landscape', width: 844, height: 390 },
  { id: 'tablet', label: 'Tablet', width: 768, height: 1024 },
  { id: 'desktop', label: 'Desktop', width: 1440, height: 900 },
  { id: 'widescreen', label: 'Widescreen', width: 1920, height: 1080 },
];

export function clampCanvasDimension(value, fallback = DEFAULT_CANVAS_WIDTH) {
  const numeric = typeof value === 'number' ? value : Number(value);
  const base = Number.isFinite(numeric) ? numeric : fallback;
  return clamp(base, MIN_CANVAS_SIZE, MAX_CANVAS_SIZE);
}

export function clampCanvasSize(width, height) {
  return [
    clampCanvasDimension(width, DEFAULT_CANVAS_WIDTH),
    clampCanvasDimension(height, DEFAULT_CANVAS_HEIGHT),
  ];
}

export function clampComponentGeometry(
  component,
  canvasWidth = DEFAULT_CANVAS_WIDTH,
  canvasHeight = DEFAULT_CANVAS_HEIGHT
) {
  const maxWidth = clampCanvasDimension(canvasWidth, DEFAULT_CANVAS_WIDTH);
  const maxHeight = clampCanvasDimension(canvasHeight, DEFAULT_CANVAS_HEIGHT);
  const width = clamp(component.width, MIN_SIZE, maxWidth);
  const height = clamp(component.height, MIN_SIZE, maxHeight);
  return {
    ...component,
    width,
    height,
    x: clamp(component.x, 0, maxWidth - width),
    y: clamp(component.y, 0, maxHeight - height),
  };
}

export const TARGETS = [
  {
    id: 'kivy',
    label: 'Kivy',
    language: 'Python',
    file: 'main.py',
    color: '#ffd43b',
    description: 'Python / KivyMD mobile app',
  },
  {
    id: 'react',
    label: 'React',
    language: 'JSX',
    file: 'App.jsx',
    color: '#61dafb',
    description: 'React component with inline styles',
  },
  {
    id: 'flutter',
    label: 'Flutter',
    language: 'Dart',
    file: 'main.dart',
    color: '#54c5f8',
    description: 'Flutter stateless widget',
  },
  {
    id: 'flet',
    label: 'Flet',
    language: 'Python',
    file: 'main.py',
    color: '#38bdf8',
    description: 'Python / Flet app',
  },
];

export const COMPONENT_DEFAULTS = {
  Button: {
    width: 140,
    height: 48,
    props: {
      label: 'Button',
      background: '#8a2be2',
      color: '#ffffff',
      fontSize: 16,
      borderRadius: 8,
    },
  },
  TextField: {
    width: 220,
    height: 48,
    props: {
      placeholder: 'Type here...',
      background: '#2a003a',
      color: '#e0e0e0',
      borderColor: '#6a0dad',
      fontSize: 15,
      borderRadius: 6,
    },
  },
  Label: {
    width: 160,
    height: 32,
    props: {
      text: 'Label',
      color: '#e0e0e0',
      fontSize: 16,
    },
  },
  Rectangle: {
    width: 120,
    height: 120,
    props: {
      background: '#8a2be2',
      borderRadius: 12,
    },
  },
  Switch: {
    width: 64,
    height: 36,
    props: {
      value: true,
      activeColor: '#8a2be2',
      inactiveColor: '#3a3a5c',
      thumbColor: '#ffffff',
    },
  },
  Checkbox: {
    width: 160,
    height: 36,
    props: {
      label: 'Checkbox',
      checked: true,
      activeColor: '#8a2be2',
      color: '#e0e0e0',
      fontSize: 15,
    },
  },
  Slider: {
    width: 200,
    height: 40,
    props: {
      value: 50,
      min: 0,
      max: 100,
      activeColor: '#8a2be2',
      inactiveColor: '#3a3a5c',
    },
  },
  ProgressBar: {
    width: 200,
    height: 24,
    props: {
      value: 60,
      color: '#8a2be2',
      trackColor: '#2a2a4a',
      borderRadius: 6,
    },
  },
  Image: {
    width: 200,
    height: 140,
    props: {
      src: 'https://picsum.photos/seed/uimaker/400/300',
      fit: 'cover',
      borderRadius: 12,
    },
  },
  Card: {
    width: 280,
    height: 140,
    props: {
      title: 'Card title',
      subtitle: 'Supporting text goes here',
      background: '#1e1e3a',
      color: '#e0e0e0',
      subtitleColor: '#9a9ab5',
      fontSize: 16,
      borderRadius: 16,
      elevation: 4,
    },
  },
  FloatingActionButton: {
    width: 56,
    height: 56,
    props: {
      icon: 'add',
      background: '#8a2be2',
      color: '#ffffff',
      borderRadius: 16,
    },
  },
  Avatar: {
    width: 64,
    height: 64,
    props: {
      initials: 'AB',
      background: '#8a2be2',
      color: '#ffffff',
      fontSize: 22,
    },
  },
  Divider: {
    width: 280,
    height: 24,
    props: {
      color: '#3a3a5c',
      thickness: 2,
    },
  },
  Icon: {
    width: 48,
    height: 48,
    props: {
      icon: 'star',
      color: '#e0e0e0',
      size: 36,
    },
  },
  Dropdown: {
    width: 220,
    height: 48,
    props: {
      options: ['Option 1', 'Option 2', 'Option 3'],
      value: 'Option 1',
      background: '#1e1e3a',
      color: '#e0e0e0',
      borderColor: '#3a3a5c',
      borderRadius: 8,
      fontSize: 14,
    },
  },
  AppBar: {
    width: 320,
    height: 64,
    props: {
      title: 'App title',
      background: '#1e1e3a',
      color: '#ffffff',
      fontSize: 20,
      borderRadius: 12,
    },
  },
  TextArea: {
    width: 240,
    height: 120,
    props: {
      placeholder: 'Write a message...',
      background: '#2a003a',
      color: '#e0e0e0',
      borderColor: '#6a0dad',
      fontSize: 15,
      borderRadius: 8,
    },
  },
  RadioButton: {
    width: 160,
    height: 36,
    props: {
      label: 'Radio option',
      checked: true,
      activeColor: '#8a2be2',
      color: '#e0e0e0',
      fontSize: 15,
    },
  },
  SearchBar: {
    width: 240,
    height: 44,
    props: {
      placeholder: 'Search...',
      background: '#1e1e3a',
      color: '#e0e0e0',
      borderColor: '#3a3a5c',
      fontSize: 14,
      borderRadius: 999,
    },
  },
  Badge: {
    width: 72,
    height: 28,
    props: {
      label: 'New',
      background: '#8a2be2',
      color: '#ffffff',
      fontSize: 12,
      borderRadius: 999,
    },
  },
  Link: {
    width: 120,
    height: 28,
    props: {
      text: 'Learn more',
      color: '#a855f7',
      fontSize: 15,
      underline: true,
    },
  },
  Alert: {
    width: 280,
    height: 64,
    props: {
      message: 'This is an alert message.',
      background: '#2a1f4a',
      color: '#e0e0e0',
      accentColor: '#fbbf24',
      fontSize: 14,
      borderRadius: 12,
    },
  },
  Circle: {
    width: 96,
    height: 96,
    props: {
      background: '#8a2be2',
      borderColor: '#a855f7',
      borderWidth: 0,
    },
  },
};

export const COMPONENT_TYPES = Object.keys(COMPONENT_DEFAULTS);

export function createComponent(
  type,
  x,
  y,
  canvasWidth = DEFAULT_CANVAS_WIDTH,
  canvasHeight = DEFAULT_CANVAS_HEIGHT
) {
  const defaults = COMPONENT_DEFAULTS[type];
  if (!defaults) {
    throw new Error(`Unknown component type: ${type}`);
  }
  const maxWidth = clampCanvasDimension(canvasWidth, DEFAULT_CANVAS_WIDTH);
  const maxHeight = clampCanvasDimension(canvasHeight, DEFAULT_CANVAS_HEIGHT);
  const width = Math.min(defaults.width, maxWidth);
  const height = Math.min(defaults.height, maxHeight);
  return {
    id: newId(),
    type,
    x: Math.round(clamp(x, 0, maxWidth - width)),
    y: Math.round(clamp(y, 0, maxHeight - height)),
    width,
    height,
    props: { ...defaults.props },
  };
}
