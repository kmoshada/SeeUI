export function downloadBlob(filename: string, blob: Blob) {
  if (typeof document === 'undefined') return;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function downloadText(
  filename: string,
  content: string,
  type = 'text/plain;charset=utf-8'
) {
  downloadBlob(filename, new Blob([content], { type }));
}
