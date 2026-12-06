import JSZip from 'jszip';
import { ProjectFile } from '../types';

const IGNORED_PATH_SEGMENTS = ['node_modules/', '.git/', 'dist/', '__MACOSX/'];

const BINARY_EXTENSIONS = new Set([
  'png',
  'jpg',
  'jpeg',
  'gif',
  'webp',
  'ico',
  'bmp',
  'avif',
  'pdf',
  'woff',
  'woff2',
  'ttf',
  'otf',
  'eot',
  'mp3',
  'wav',
  'ogg',
  'mp4',
  'webm',
  'zip',
  'gz',
  'tar',
  'wasm',
  'exe',
  'bin',
]);

const MIME_BY_EXT: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  ico: 'image/x-icon',
  bmp: 'image/bmp',
  avif: 'image/avif',
  svg: 'image/svg+xml',
  pdf: 'application/pdf',
  woff: 'font/woff',
  woff2: 'font/woff2',
  mp3: 'audio/mpeg',
  mp4: 'video/mp4',
};

export function isBinaryFilePath(filePath: string): boolean {
  const ext = filePath.split('.').pop()?.toLowerCase() || '';
  return BINARY_EXTENSIONS.has(ext);
}

export function getMimeType(filePath: string): string {
  const ext = filePath.split('.').pop()?.toLowerCase() || '';
  return MIME_BY_EXT[ext] || 'application/octet-stream';
}

export function shouldIgnoreZipPath(rawPath: string): boolean {
  const normalized = rawPath.replace(/^\/+/, '');
  if (!normalized || normalized.endsWith('/')) return true;
  if (normalized.split('/').some((seg) => seg === '.DS_Store' || seg === 'Thumbs.db')) return true;
  return IGNORED_PATH_SEGMENTS.some(
    (ignored) => normalized.startsWith(ignored) || normalized.includes(`/${ignored}`)
  );
}

export async function importProjectFromZip(
  file: File
): Promise<{ projectName: string; files: ProjectFile[]; skippedCount: number }> {
  const zip = await JSZip.loadAsync(file);
  const rawEntries: Array<{ path: string; entry: JSZip.JSZipObject }> = [];
  let skippedCount = 0;

  zip.forEach((relativePath, entry) => {
    if (entry.dir) return;
    if (shouldIgnoreZipPath(relativePath)) {
      skippedCount += 1;
      return;
    }
    rawEntries.push({ path: relativePath.replace(/^\/+/, ''), entry });
  });

  // Strip a single shared root folder if all files live inside one wrapper directory
  const firstSegments = new Set(
    rawEntries.map((item) => (item.path.includes('/') ? item.path.split('/')[0] : ''))
  );
  const stripRootPrefix =
    rawEntries.length > 0 && firstSegments.size === 1 && !firstSegments.has('')
      ? `${Array.from(firstSegments)[0]}/`
      : '';

  const now = new Date().toISOString();
  const files: ProjectFile[] = [];

  for (const item of rawEntries) {
    const cleanPath = stripRootPrefix ? item.path.slice(stripRootPrefix.length) : item.path;
    if (!cleanPath) continue;

    const binary = isBinaryFilePath(cleanPath);
    if (binary) {
      const base64 = await item.entry.async('base64');
      files.push({
        path: cleanPath,
        content: base64,
        isBinary: true,
        mimeType: getMimeType(cleanPath),
        updatedAt: now,
      });
    } else {
      const text = await item.entry.async('string');
      files.push({
        path: cleanPath,
        content: text,
        isBinary: false,
        updatedAt: now,
      });
    }
  }

  files.sort((a, b) => a.path.localeCompare(b.path));
  const projectName = file.name.replace(/\.zip$/i, '') || 'imported-project';
  return { projectName, files, skippedCount };
}

export async function exportProjectToZip(projectName: string, files: ProjectFile[]): Promise<void> {
  const zip = new JSZip();

  for (const file of files) {
    const cleanPath = file.path.replace(/^\/+/, '');
    if (!cleanPath) continue;
    if (file.isBinary) {
      zip.file(cleanPath, file.content, { base64: true });
    } else {
      zip.file(cleanPath, file.content);
    }
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${projectName.replace(/[^a-zA-Z0-9._-]+/g, '-')}.zip`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
