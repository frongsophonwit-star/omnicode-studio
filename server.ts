import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_PRIMARY = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Add it in AI Studio Secrets or enable a Custom Colab Endpoint in Settings.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isSafeExternalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === '169.254.169.254' ||
      host === 'metadata.google.internal' ||
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1'
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

interface IncomingProjectFile {
  path: string;
  content: string;
  isBinary?: boolean;
  mimeType?: string;
}

interface ChatHistoryEntry {
  role: 'user' | 'assistant';
  content: string;
}

function formatWorkspaceContext(
  files: IncomingProjectFile[],
  activeFile: string | null,
  projectType: string
): string {
  const textFiles = files.filter((f) => !f.isBinary);
  const binaryFiles = files.filter((f) => f.isBinary);
  const summaryLines = [
    `Project Template: ${projectType}`,
    `Active File: ${activeFile || '(none)'}`,
    `Text Files (${textFiles.length}): ${textFiles.map((f) => f.path).join(', ')}`,
    binaryFiles.length > 0
      ? `Binary/Asset Files (${binaryFiles.length}): ${binaryFiles.map((f) => f.path).join(', ')}`
      : 'Binary/Asset Files: none',
  ];

  // Prioritize active file + key config/entry files within a safe character budget
  const MAX_TOTAL_CHARS = 48000;
  let usedChars = 0;
  const sortedFiles = [...textFiles].sort((a, b) => {
    if (a.path === activeFile) return -1;
    if (b.path === activeFile) return 1;
    return a.path.length - b.path.length;
  });

  const fileBlocks: string[] = [];
  for (const file of sortedFiles) {
    const snippet =
      file.content.length > 14000
        ? `${file.content.slice(0, 14000)}\n/* ... truncated (${file.content.length} chars total) ... */`
        : file.content;
    if (usedChars + snippet.length > MAX_TOTAL_CHARS) {
      fileBlocks.push(`--- FILE: ${file.path} (omitted due to size budget) ---`);
      continue;
    }
    usedChars += snippet.length;
    fileBlocks.push(`--- FILE: ${file.path} ---\n${snippet}`);
  }

  return `${summaryLines.join('\n')}\n\n${fileBlocks.join('\n\n')}`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '50mb' }));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'OmniCode Studio API',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      model: MODEL_PRIMARY,
      timestamp: new Date().toISOString(),
    });
  });

  // AI Copilot Chat (supports Thai & English, returns Thinking Steps, Execution Plan, Reply, and Multi-File edits)
  app.post('/api/ai/chat', async (req, res) => {
    try {
      const {
        prompt,
        history = [],
        files = [],
        activeFile = null,
        projectType = 'html-tailwind',
        colabEndpoint = '',
        useColab = false,
        consoleErrors = [],
      } = req.body as {
        prompt?: string;
        history?: ChatHistoryEntry[];
        files?: IncomingProjectFile[];
        activeFile?: string | null;
        projectType?: string;
        colabEndpoint?: string;
        useColab?: boolean;
        consoleErrors?: string[];
      };

      if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
        res.status(400).json({ error: 'Prompt is required.' });
        return;
      }

      if (useColab && colabEndpoint && colabEndpoint.trim()) {
        if (!isSafeExternalUrl(colabEndpoint.trim())) {
          res.status(400).json({ error: 'Invalid Colab Endpoint URL.' });
          return;
        }
        const endpoint = `${colabEndpoint.trim().replace(/\/$/, '')}/chat`;
        const colabRes = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt,
            history,
            files,
            activeFile,
            projectType,
            consoleErrors,
          }),
        });
        if (!colabRes.ok) {
          const text = await colabRes.text();
          res.status(colabRes.status).json({
            error: `Colab endpoint returned HTTP ${colabRes.status}: ${text.slice(0, 300)}`,
          });
          return;
        }
        const colabData = await colabRes.json();
        res.json({
          engine: 'colab',
          thinkingSteps: Array.isArray(colabData.thinkingSteps)
            ? colabData.thinkingSteps
            : ['Connected to Colab custom AI backend'],
          executionPlan: Array.isArray(colabData.executionPlan)
            ? colabData.executionPlan
            : [],
          reply: colabData.reply || colabData.text || JSON.stringify(colabData),
          files: Array.isArray(colabData.files) ? colabData.files : [],
        });
        return;
      }

      const ai = getGeminiClient();
      const workspaceContext = formatWorkspaceContext(files, activeFile, projectType);
      const historyBlock =
        history.length > 0
          ? history
              .slice(-8)
              .map((h) => `${h.role === 'user' ? 'USER' : 'ASSISTANT'}: ${h.content}`)
              .join('\n')
          : '(no prior conversation)';
      const errorBlock =
        consoleErrors.length > 0
          ? `\nRecent Live Preview Console/Runtime Errors:\n${consoleErrors.slice(-10).join('\n')}`
          : '';

      const systemInstruction = `You are OmniCode Studio AI Copilot — a senior full-stack software architect and IDE coding engine.
Language Rules:
- Understand and respond fluently in the exact language used by the user (Thai, English, or mixed Thai+English).
- Write clear, helpful thinkingSteps, executionPlan, reply, and code comments matching the user's prompt language.
- If the user asks a question or asks to explain code without requesting file edits, return an empty "files" array.
- If the user asks to create, fix, beautify, refactor, or add features, return COMPLETE, production-ready file contents (never partial snippets or "...rest of code...") in the "files" array so they can be applied directly to the editor via Auto-Queue.
- Support all file types (.html, .tsx, .ts, .js, .css, .gs, .json, .md, .py, .sql, .csv, .txt, .svg, etc.).
- For HTML/Tailwind projects, ensure index.html renders cleanly inside a sandboxed iframe.
- For React+Vite projects, keep src/App.tsx clean and self-contained or properly structured with relative imports.
- For Google Apps Script projects, preserve Code.gs functions (doGet, doPost, SpreadsheetApp helpers) and HTML sidebar/webapp files.`;

      const fullPrompt = `WORKSPACE SNAPSHOT:
${workspaceContext}
${errorBlock}

CONVERSATION HISTORY:
${historyBlock}

CURRENT USER REQUEST:
${prompt}`;

      const response = await ai.models.generateContent({
        model: MODEL_PRIMARY,
        contents: fullPrompt,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              thinkingSteps: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description:
                  '3 to 6 concise, transparent reasoning steps analyzing the request, architecture, and edge cases.',
              },
              executionPlan: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description:
                  'Ordered step-by-step execution checklist showing which files or logic will be touched.',
              },
              reply: {
                type: Type.STRING,
                description:
                  'Clear summary of the changes made or answer to the user, in the same language as the user prompt (Thai or English).',
              },
              files: {
                type: Type.ARRAY,
                description:
                  'Complete file updates/creations/deletions to apply to the workspace. Leave empty for pure Q&A.',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    path: {
                      type: Type.STRING,
                      description: 'Relative file path without leading slash, e.g. index.html or src/App.tsx',
                    },
                    action: {
                      type: Type.STRING,
                      description: 'One of: create, update, delete',
                    },
                    content: {
                      type: Type.STRING,
                      description: 'Full complete file content (empty string if action is delete)',
                    },
                    summary: {
                      type: Type.STRING,
                      description: 'One-line description of what changed in this file',
                    },
                  },
                  required: ['path', 'action', 'content', 'summary'],
                },
              },
            },
            required: ['thinkingSteps', 'executionPlan', 'reply', 'files'],
          },
        },
      });

      const rawText = (response.text || '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'Gemini returned an empty response.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json({
        engine: 'gemini',
        model: MODEL_PRIMARY,
        thinkingSteps: Array.isArray(parsed.thinkingSteps) ? parsed.thinkingSteps : [],
        executionPlan: Array.isArray(parsed.executionPlan) ? parsed.executionPlan : [],
        reply: typeof parsed.reply === 'string' ? parsed.reply : '',
        files: Array.isArray(parsed.files) ? parsed.files : [],
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unexpected AI Copilot error';
      console.error('[API /api/ai/chat]', message);
      res.status(500).json({ error: message });
    }
  });

  // Inline Copilot Ghost Suggest (Alt + \)
  app.post('/api/ai/inline-suggest', async (req, res) => {
    try {
      const { filePath, prefix, suffix } = req.body as {
        filePath?: string;
        prefix?: string;
        suffix?: string;
      };

      const ai = getGeminiClient();
      const clippedPrefix = (prefix || '').slice(-3000);
      const clippedSuffix = (suffix || '').slice(0, 1200);

      const response = await ai.models.generateContent({
        model: MODEL_PRIMARY,
        contents: `File: ${filePath || 'untitled.ts'}
Complete the code right at <CURSOR>. Return ONLY the code snippet to insert at <CURSOR> with no markdown fences, no commentary, and no repetition of the prefix. Keep it concise (1 to 8 lines).

<PREFIX>
${clippedPrefix}
<CURSOR>
${clippedSuffix}
<SUFFIX>`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'You are an inline IDE autocomplete engine. Return strictly raw code text to insert at <CURSOR>. Never wrap in triple backticks.',
        },
      });

      let suggestion = (response.text || '').replace(/^```[\w-]*\n?/, '').replace(/\n?```$/, '');
      if (suggestion.startsWith('\n') && clippedPrefix.endsWith('\n')) {
        suggestion = suggestion.slice(1);
      }
      res.json({ suggestion });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Inline suggestion failed';
      console.error('[API /api/ai/inline-suggest]', message);
      res.status(500).json({ error: message });
    }
  });

  // Selection Inline Edit with Before/After Diff
  app.post('/api/ai/inline-edit', async (req, res) => {
    try {
      const { filePath, fullContent, selectedCode, instruction } = req.body as {
        filePath?: string;
        fullContent?: string;
        selectedCode?: string;
        instruction?: string;
      };

      if (!selectedCode || !instruction) {
        res.status(400).json({ error: 'Selected code and instruction are required.' });
        return;
      }

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: MODEL_PRIMARY,
        contents: `File: ${filePath || 'untitled.ts'}
Instruction (Thai or English): ${instruction}

Selected Code to Rewrite:
\`\`\`
${selectedCode}
\`\`\`

Surrounding File Context (reference only):
\`\`\`
${(fullContent || '').slice(0, 8000)}
\`\`\``,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'Rewrite ONLY the selected code block according to the user instruction while preserving surrounding indentation and compatibility. Respond as JSON with editedCode and explanation.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              editedCode: {
                type: Type.STRING,
                description: 'The exact replacement code for the selected block (no markdown fences).',
              },
              explanation: {
                type: Type.STRING,
                description: 'Brief explanation of the edit in the same language as the instruction.',
              },
            },
            required: ['editedCode', 'explanation'],
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      res.json({
        editedCode: typeof parsed.editedCode === 'string' ? parsed.editedCode : selectedCode,
        explanation: typeof parsed.explanation === 'string' ? parsed.explanation : '',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Inline edit failed';
      console.error('[API /api/ai/inline-edit]', message);
      res.status(500).json({ error: message });
    }
  });

  // One-Click Auto-Deploy via GitHub REST API -> Cloudflare Pages
  app.post('/api/deploy/github', async (req, res) => {
    const steps: Array<{ label: string; status: 'done' | 'error'; detail: string; timestamp: string }> = [];
    const pushStep = (label: string, status: 'done' | 'error', detail: string) => {
      steps.push({ label, status, detail, timestamp: new Date().toISOString() });
    };

    try {
      const { token, repo, branch = 'main', commitMessage, files = [], cloudflareDeployHook = '' } = req.body as {
        token?: string;
        repo?: string;
        branch?: string;
        commitMessage?: string;
        files?: IncomingProjectFile[];
        cloudflareDeployHook?: string;
      };

      if (!token || !repo) {
        res.status(400).json({
          error: 'GitHub Personal Access Token and Repository (owner/repo) are required in Settings.',
          steps,
        });
        return;
      }

      const cleanRepo = repo.trim().replace(/^https?:\/\/github\.com\//, '').replace(/\.git$/, '');
      if (!/^[\w.-]+\/[\w.-]+$/.test(cleanRepo)) {
        res.status(400).json({
          error: 'Repository must be in "owner/repo" format.',
          steps,
        });
        return;
      }

      const ghHeaders = {
        Authorization: `Bearer ${token.trim()}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'OmniCode-Studio',
        'Content-Type': 'application/json',
      };

      const apiBase = `https://api.github.com/repos/${cleanRepo}`;

      // 1. Get branch ref
      const refRes = await fetch(`${apiBase}/git/ref/heads/${encodeURIComponent(branch)}`, {
        headers: ghHeaders,
      });
      if (!refRes.ok) {
        const errBody = await refRes.text();
        pushStep('Resolve Branch Ref', 'error', `HTTP ${refRes.status}: ${errBody.slice(0, 180)}`);
        res.status(refRes.status).json({
          error: `Unable to read branch "${branch}" on ${cleanRepo}. Check PAT permissions and branch name.`,
          steps,
        });
        return;
      }
      const refJson = (await refRes.json()) as { object: { sha: string } };
      const latestCommitSha = refJson.object.sha;
      pushStep('Resolve Branch Ref', 'done', `HEAD @ ${latestCommitSha.slice(0, 7)} (${branch})`);

      // 2. Get base commit tree
      const commitRes = await fetch(`${apiBase}/git/commits/${latestCommitSha}`, {
        headers: ghHeaders,
      });
      if (!commitRes.ok) {
        throw new Error(`Failed to fetch base commit (${commitRes.status})`);
      }
      const commitJson = (await commitRes.json()) as { tree: { sha: string } };
      const baseTreeSha = commitJson.tree.sha;
      pushStep('Read Base Tree', 'done', `Tree SHA ${baseTreeSha.slice(0, 7)}`);

      // 3. Create blobs for all project files
      const treeEntries: Array<{ path: string; mode: string; type: string; sha: string }> = [];
      for (const file of files) {
        const cleanPath = file.path.replace(/^\/+/, '');
        if (!cleanPath) continue;
        const blobRes = await fetch(`${apiBase}/git/blobs`, {
          method: 'POST',
          headers: ghHeaders,
          body: JSON.stringify({
            content: file.isBinary ? file.content : file.content,
            encoding: file.isBinary ? 'base64' : 'utf-8',
          }),
        });
        if (!blobRes.ok) {
          const bErr = await blobRes.text();
          throw new Error(`Failed to upload blob for ${cleanPath}: ${bErr.slice(0, 140)}`);
        }
        const blobJson = (await blobRes.json()) as { sha: string };
        treeEntries.push({
          path: cleanPath,
          mode: '100644',
          type: 'blob',
          sha: blobJson.sha,
        });
      }
      pushStep('Upload Project Blobs', 'done', `Uploaded ${treeEntries.length} files to GitHub`);

      // 4. Create new Git tree
      const treeRes = await fetch(`${apiBase}/git/trees`, {
        method: 'POST',
        headers: ghHeaders,
        body: JSON.stringify({
          base_tree: baseTreeSha,
          tree: treeEntries,
        }),
      });
      if (!treeRes.ok) {
        const tErr = await treeRes.text();
        throw new Error(`Failed to create Git tree: ${tErr.slice(0, 160)}`);
      }
      const treeJson = (await treeRes.json()) as { sha: string };
      pushStep('Create Git Tree', 'done', `New Tree ${treeJson.sha.slice(0, 7)}`);

      // 5. Create new Commit
      const newCommitRes = await fetch(`${apiBase}/git/commits`, {
        method: 'POST',
        headers: ghHeaders,
        body: JSON.stringify({
          message: commitMessage || `OmniCode Studio auto-deploy (${new Date().toISOString()})`,
          tree: treeJson.sha,
          parents: [latestCommitSha],
        }),
      });
      if (!newCommitRes.ok) {
        const cErr = await newCommitRes.text();
        throw new Error(`Failed to create commit: ${cErr.slice(0, 160)}`);
      }
      const newCommitJson = (await newCommitRes.json()) as { sha: string; html_url?: string };
      pushStep('Create Commit', 'done', `Commit ${newCommitJson.sha.slice(0, 7)}`);

      // 6. Push / Update Branch Ref
      const patchRefRes = await fetch(`${apiBase}/git/refs/heads/${encodeURIComponent(branch)}`, {
        method: 'PATCH',
        headers: ghHeaders,
        body: JSON.stringify({
          sha: newCommitJson.sha,
          force: false,
        }),
      });
      if (!patchRefRes.ok) {
        const pErr = await patchRefRes.text();
        throw new Error(`Failed to push ref heads/${branch}: ${pErr.slice(0, 160)}`);
      }
      pushStep(
        'Push to GitHub Branch',
        'done',
        `Pushed ${cleanRepo}@${branch} — Cloudflare Pages build triggered automatically`
      );

      // 7. Optional Cloudflare Deploy Hook
      if (cloudflareDeployHook && isSafeExternalUrl(cloudflareDeployHook.trim())) {
        const hookRes = await fetch(cloudflareDeployHook.trim(), { method: 'POST' });
        pushStep(
          'Trigger Cloudflare Deploy Hook',
          hookRes.ok ? 'done' : 'error',
          hookRes.ok ? `Webhook accepted (HTTP ${hookRes.status})` : `Webhook returned HTTP ${hookRes.status}`
        );
      }

      res.json({
        ok: true,
        commitSha: newCommitJson.sha,
        commitUrl: `https://github.com/${cleanRepo}/commit/${newCommitJson.sha}`,
        repo: cleanRepo,
        branch,
        fileCount: treeEntries.length,
        steps,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'GitHub Auto-Deploy failed';
      pushStep('Deploy Pipeline Error', 'error', message);
      res.status(500).json({ error: message, steps });
    }
  });

  // Optional Direct Colab Backend Deploy (POST /deploy_cloudflare)
  app.post('/api/deploy/colab', async (req, res) => {
    try {
      const { colabEndpoint, projectName, files = [], cloudflareAccountId = '', cloudflareProjectName = '' } =
        req.body as {
          colabEndpoint?: string;
          projectName?: string;
          files?: IncomingProjectFile[];
          cloudflareAccountId?: string;
          cloudflareProjectName?: string;
        };

      if (!colabEndpoint || !isSafeExternalUrl(colabEndpoint.trim())) {
        res.status(400).json({ error: 'A valid Colab Endpoint URL is required in Settings.' });
        return;
      }

      const targetUrl = `${colabEndpoint.trim().replace(/\/$/, '')}/deploy_cloudflare`;
      const colabRes = await fetch(targetUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectName,
          cloudflareAccountId,
          cloudflareProjectName,
          files,
        }),
      });

      const text = await colabRes.text();
      let payload: Record<string, unknown> = {};
      try {
        payload = JSON.parse(text);
      } catch {
        payload = { raw: text };
      }

      if (!colabRes.ok) {
        res.status(colabRes.status).json({
          error: `Colab /deploy_cloudflare failed (HTTP ${colabRes.status})`,
          details: payload,
        });
        return;
      }

      res.json({
        ok: true,
        endpoint: targetUrl,
        result: payload,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Colab direct deploy failed';
      res.status(500).json({ error: message });
    }
  });

  // Real connection tester for System Flow (n8n Map) nodes
  app.post('/api/proxy/ping', async (req, res) => {
    const start = Date.now();
    try {
      const { url, method = 'GET' } = req.body as { url?: string; method?: string };
      if (!url || !isSafeExternalUrl(url.trim())) {
        res.status(400).json({
          ok: false,
          error: 'Please enter a valid public https:// or http:// URL.',
          latencyMs: 0,
        });
        return;
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6500);
      try {
        const response = await fetch(url.trim(), {
          method: method === 'HEAD' ? 'HEAD' : 'GET',
          signal: controller.signal,
          redirect: 'follow',
        });
        const latencyMs = Date.now() - start;
        res.json({
          ok: response.status < 500,
          status: response.status,
          statusText: response.statusText || 'OK',
          latencyMs,
        });
      } finally {
        clearTimeout(timeout);
      }
    } catch (err) {
      const latencyMs = Date.now() - start;
      const message = err instanceof Error ? err.message : 'Connection failed';
      res.json({
        ok: false,
        status: 0,
        statusText: message,
        latencyMs,
      });
    }
  });

  // Vite Dev Middleware or Static Production Server
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`OmniCode Studio listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start OmniCode Studio server:', err);
  process.exit(1);
});
