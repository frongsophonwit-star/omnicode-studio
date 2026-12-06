import { Project, ProjectFile } from '../types';

const CONSOLE_BRIDGE_SCRIPT = `<script>
(function() {
  function send(level, args) {
    try {
      var msg = Array.from(args).map(function(a) {
        if (typeof a === 'object' && a !== null) {
          try { return JSON.stringify(a); } catch (e) { return String(a); }
        }
        return String(a);
      }).join(' ');
      window.parent.postMessage({ source: 'omnicode-preview', level: level, message: msg }, '*');
    } catch (e) {}
  }
  ['log', 'info', 'warn', 'error'].forEach(function(lvl) {
    var orig = console[lvl];
    console[lvl] = function() {
      send(lvl, arguments);
      if (orig) orig.apply(console, arguments);
    };
  });
  window.addEventListener('error', function(e) {
    send('error', [e.message + (e.lineno ? ' (line ' + e.lineno + ')' : '')]);
  });
  window.addEventListener('unhandledrejection', function(e) {
    send('error', ['Unhandled Promise Rejection: ' + (e.reason && e.reason.message ? e.reason.message : String(e.reason))]);
  });
})();
</script>`;

function normalizePath(p: string): string {
  return p.replace(/^\.\//, '').replace(/^\/+/, '');
}

function buildAssetMap(files: ProjectFile[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const file of files) {
    const key = normalizePath(file.path);
    if (file.isBinary) {
      map.set(key, `data:${file.mimeType || 'application/octet-stream'};base64,${file.content}`);
    } else if (key.endsWith('.svg')) {
      const encoded = encodeURIComponent(file.content);
      map.set(key, `data:image/svg+xml;charset=utf-8,${encoded}`);
    }
  }
  return map;
}

function inlineAssets(html: string, files: ProjectFile[]): string {
  const byPath = new Map<string, ProjectFile>();
  files.forEach((f) => byPath.set(normalizePath(f.path), f));
  const assetDataUris = buildAssetMap(files);

  let output = html;

  // Inline local <link rel="stylesheet" href="...">
  output = output.replace(
    /<link\s+[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*\/?>/gi,
    (match, href: string) => {
      if (/^https?:\/\//i.test(href)) return match;
      const target = byPath.get(normalizePath(href));
      if (!target || target.isBinary) return match;
      return `<style data-file="${target.path}">\n${target.content}\n</style>`;
    }
  );

  // Inline local <script src="..."></script>
  output = output.replace(
    /<script\s+[^>]*src=["']([^"']+)["'][^>]*>\s*<\/script>/gi,
    (match, src: string) => {
      if (/^https?:\/\//i.test(src)) return match;
      const target = byPath.get(normalizePath(src));
      if (!target || target.isBinary) return match;
      return `<script data-file="${target.path}">\n${target.content}\n</script>`;
    }
  );

  // Replace local <img src="..."> with base64/SVG data URIs
  output = output.replace(
    /(<img\s+[^>]*src=["'])([^"']+)(["'][^>]*>)/gi,
    (match, prefix: string, src: string, suffix: string) => {
      if (/^(https?:|data:)/i.test(src)) return match;
      const uri = assetDataUris.get(normalizePath(src));
      return uri ? `${prefix}${uri}${suffix}` : match;
    }
  );

  return output;
}

function buildReactPreviewHtml(project: Project): string {
  const appFile =
    project.files.find((f) => normalizePath(f.path) === 'src/App.tsx') ||
    project.files.find((f) => f.path.endsWith('.tsx') || f.path.endsWith('.jsx'));

  const cssFiles = project.files
    .filter((f) => f.path.endsWith('.css') && !f.isBinary)
    .map((f) => f.content)
    .join('\n');

  if (!appFile) {
    return `<!doctype html><html><body style="background:#0B0F17;color:#94A3B8;font-family:sans-serif;padding:32px;">No React component (.tsx/.jsx) found to preview.</body></html>`;
  }

  // Transform standard ES module React imports into browser-runnable JSX with Babel standalone
  const cleanedSource = appFile.content
    .replace(/import\s+React\s*,?\s*\{([^}]*)\}\s+from\s+['"]react['"];?/g, 'const {$1} = React;')
    .replace(/import\s+\{([^}]*)\}\s+from\s+['"]react['"];?/g, 'const {$1} = React;')
    .replace(/import\s+React\s+from\s+['"]react['"];?/g, '')
    .replace(/import\s+[^;]+from\s+['"][^'"]+['"];?/g, '')
    .replace(/export\s+default\s+function\s+([A-Za-z0-9_]+)/g, 'function $1')
    .replace(/export\s+default\s+/g, 'const App = ');

  const matchFn = appFile.content.match(/export\s+default\s+function\s+([A-Za-z0-9_]+)/);
  const rootComponentName = matchFn ? matchFn[1] : 'App';

  return `<!doctype html>
<html lang="th">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${project.name}</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@500;600;700&display=swap" rel="stylesheet" />
    <script crossorigin src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
    <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
    <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
    <style>${cssFiles}</style>
    ${CONSOLE_BRIDGE_SCRIPT}
  </head>
  <body class="bg-[#0B0F17] text-slate-100">
    <div id="root"></div>
    <script type="text/babel" data-presets="react,typescript">
${cleanedSource}

const __rootEl = document.getElementById('root');
if (__rootEl && typeof ${rootComponentName} !== 'undefined') {
  ReactDOM.createRoot(__rootEl).render(React.createElement(${rootComponentName}));
}
    </script>
  </body>
</html>`;
}

export function buildPreviewHtml(project: Project): string {
  const htmlFile =
    project.files.find((f) => normalizePath(f.path) === 'index.html') ||
    project.files.find((f) => normalizePath(f.path).toLowerCase() === 'webapp.html') ||
    project.files.find((f) => f.path.endsWith('.html'));

  const isReactProject =
    project.template === 'react-vite' ||
    project.files.some((f) => normalizePath(f.path) === 'src/App.tsx');

  if (isReactProject && project.files.some((f) => f.path.endsWith('.tsx') || f.path.endsWith('.jsx'))) {
    return buildReactPreviewHtml(project);
  }

  if (htmlFile && !htmlFile.isBinary) {
    let html = inlineAssets(htmlFile.content, project.files);
    if (html.includes('<head>')) {
      html = html.replace('<head>', `<head>\n${CONSOLE_BRIDGE_SCRIPT}`);
    } else {
      html = `${CONSOLE_BRIDGE_SCRIPT}\n${html}`;
    }
    return html;
  }

  // Fallback for Code.gs or non-HTML projects
  const active = project.files.find((f) => f.path === project.activeFile) || project.files[0];
  return `<!doctype html>
<html lang="th">
  <head>
    <meta charset="UTF-8" />
    <script src="https://cdn.tailwindcss.com"></script>
    ${CONSOLE_BRIDGE_SCRIPT}
  </head>
  <body class="bg-[#0B0F17] text-slate-200 p-8 font-sans">
    <div class="max-w-2xl mx-auto border border-slate-800 rounded-xl p-6 bg-slate-900/60 space-y-3">
      <p class="text-xs text-blue-400 font-medium">Preview Sandbox</p>
      <h2 class="text-lg font-semibold">${project.name}</h2>
      <p class="text-sm text-slate-400">Add an <code>index.html</code> or <code>WebApp.html</code> file to render a live interactive web preview. Currently inspecting <code>${active?.path || 'workspace'}</code>.</p>
    </div>
  </body>
</html>`;
}
