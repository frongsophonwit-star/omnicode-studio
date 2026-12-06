import {
  BillingSubscriber,
  FlowEdge,
  FlowNode,
  Project,
  ProjectFile,
  ProjectTemplate,
  StudioSettings,
} from '../types';

const nowIso = () => new Date().toISOString();

export const DEFAULT_SETTINGS: StudioSettings = {
  aiEngine: 'gemini',
  colabEndpoint: '',
  githubToken: '',
  githubRepo: '',
  githubBranch: 'main',
  githubCommitPrefix: 'deploy(omnicode):',
  cloudflareAccountId: '',
  cloudflareProjectName: 'omnicode-web-main',
  cloudflareDeployHook: '',
  gasWebAppUrl: '',
  n8nWebhookUrl: '',
  ownerSecretKey: 'OMNI-OWNER-2026',
  ownerPin: '2026',
  autoDeployAfterAi: false,
  demoDataEnabled: true,
  promptPayId: '089-456-7890',
  promptPayName: 'OmniCode Studio (TH)',
};

export function createTemplateFiles(template: ProjectTemplate, projectName: string): ProjectFile[] {
  const ts = nowIso();

  if (template === 'react-vite') {
    return [
      {
        path: 'index.html',
        updatedAt: ts,
        content: `<!doctype html>
<html lang="th">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${projectName}</title>
    <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@500;600;700&display=swap" rel="stylesheet" />
  </head>
  <body class="bg-slate-950 text-slate-100">
    <div id="root"></div>
    <script type="module" src="/src/App.tsx"></script>
  </body>
</html>`,
      },
      {
        path: 'src/App.tsx',
        updatedAt: ts,
        content: `import React, { useState } from 'react';

interface TaskItem {
  id: number;
  title: string;
  assignee: string;
  done: boolean;
}

export default function App() {
  const [tasks, setTasks] = useState<TaskItem[]>([
    { id: 1, title: 'ตรวจเช็คออเดอร์และซิงค์เข้า Google Sheets', assignee: 'Somchai', done: true },
    { id: 2, title: 'ยืนยันสลิปโอนเงินลูกค้าแพ็กเกจรายปี', assignee: 'Nattapong', done: false },
    { id: 3, title: 'อัปเดตหน้า Web Main ผ่าน Cloudflare Pages', assignee: 'Ploy', done: false },
  ]);
  const [input, setInput] = useState('');

  const addTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    setTasks((prev) => [
      { id: Date.now(), title: input.trim(), assignee: 'Staff', done: false },
      ...prev,
    ]);
    setInput('');
  };

  const toggleTask = (id: number) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  };

  const completed = tasks.filter((t) => t.done).length;

  return (
    <div className="min-h-screen bg-[#0B0F17] text-slate-100 p-6 md:p-10 font-sans">
      <div className="max-w-3xl mx-auto space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-5">
          <div>
            <p className="text-xs font-medium text-blue-400">Staff Operations Console</p>
            <h1 className="text-2xl font-bold tracking-tight mt-1">${projectName}</h1>
          </div>
          <div className="text-sm text-slate-400 tabular-nums">
            Completed {completed} / {tasks.length} tasks
          </div>
        </header>

        <form onSubmit={addTask} className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="เพิ่มงานใหม่สำหรับทีม (ภาษาไทยหรือ English)..."
            className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
          />
          <button
            type="submit"
            className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium rounded-lg transition-colors"
          >
            Add Task
          </button>
        </form>

        <div className="divide-y divide-slate-800/80 border border-slate-800 rounded-xl bg-slate-900/50">
          {tasks.map((task) => (
            <label
              key={task.id}
              className="flex items-center justify-between gap-4 px-4 py-3.5 hover:bg-slate-800/40 cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={task.done}
                  onChange={() => toggleTask(task.id)}
                  className="w-4 h-4 rounded border-slate-700 bg-slate-950 text-blue-500"
                />
                <span className={task.done ? 'line-through text-slate-500 text-sm' : 'text-slate-100 text-sm'}>
                  {task.title}
                </span>
              </div>
              <span className="text-xs text-slate-400">{task.assignee}</span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}`,
      },
      {
        path: 'src/styles.css',
        updatedAt: ts,
        content: `body {
  font-family: 'Plus Jakarta Sans', 'Noto Sans Thai', sans-serif;
  margin: 0;
}`,
      },
      {
        path: 'package.json',
        updatedAt: ts,
        content: JSON.stringify(
          {
            name: projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
            private: true,
            version: '1.0.0',
            type: 'module',
            scripts: {
              dev: 'vite',
              build: 'vite build',
              preview: 'vite preview',
            },
            dependencies: {
              react: '^19.0.0',
              'react-dom': '^19.0.0',
            },
          },
          null,
          2
        ),
      },
    ];
  }

  if (template === 'gas') {
    return [
      {
        path: 'Code.gs',
        updatedAt: ts,
        content: `/**
 * OmniCode Studio — Google Apps Script Backend (Code.gs)
 * รองรับการเชื่อมต่อ Google Sheets + Web App + n8n Webhook
 */

const SHEET_NAME = 'Subscriptions';

function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || 'ui';
  if (action === 'health') {
    return jsonResponse({ ok: true, service: 'OmniCode GAS API', ts: new Date().toISOString() });
  }
  return HtmlService.createHtmlOutputFromFile('WebApp')
    .setTitle('${projectName}')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function doPost(e) {
  try {
    const payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
    if (!sheet) {
      return jsonResponse({ ok: false, error: 'Sheet not found: ' + SHEET_NAME });
    }
    sheet.appendRow([
      new Date().toISOString(),
      payload.email || '',
      payload.plan || 'MONTHLY',
      payload.status || 'PENDING',
      payload.note || '',
    ]);
    return jsonResponse({ ok: true, saved: true });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}`,
      },
      {
        path: 'WebApp.html',
        updatedAt: ts,
        content: `<!doctype html>
<html lang="th">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${projectName}</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@400;500;600;700&display=swap" rel="stylesheet" />
    <style>
      body { font-family: 'Noto Sans Thai', sans-serif; }
    </style>
  </head>
  <body class="bg-slate-950 text-slate-100 min-h-screen p-6">
    <div class="max-w-xl mx-auto border border-slate-800 rounded-xl bg-slate-900/70 p-6 space-y-5">
      <div>
        <p class="text-xs text-emerald-400 font-medium">Google Apps Script Web App</p>
        <h1 class="text-xl font-bold mt-1">${projectName}</h1>
        <p class="text-sm text-slate-400 mt-1">บันทึกข้อมูลคำสั่งซื้อหรือแจ้งโอนเงินเข้า Google Sheets อัตโนมัติ</p>
      </div>
      <form id="gasForm" class="space-y-3">
        <div>
          <label class="block text-xs text-slate-400 mb-1">อีเมลผู้ใช้งาน</label>
          <input id="email" type="email" required placeholder="customer@example.com" class="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm" />
        </div>
        <div>
          <label class="block text-xs text-slate-400 mb-1">แพ็กเกจ</label>
          <select id="plan" class="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm">
            <option value="MONTHLY">Monthly (30 วัน) — ฿290</option>
            <option value="YEARLY">Yearly (365 วัน) — ฿2,490</option>
          </select>
        </div>
        <button type="submit" class="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-sm font-semibold transition-colors">
          บันทึกลง Google Sheets
        </button>
      </form>
      <div id="result" class="text-xs text-slate-300 font-mono hidden p-3 rounded-lg bg-slate-950 border border-slate-800"></div>
    </div>
    <script>
      document.getElementById('gasForm').addEventListener('submit', function(e) {
        e.preventDefault();
        const email = document.getElementById('email').value;
        const plan = document.getElementById('plan').value;
        const out = document.getElementById('result');
        out.classList.remove('hidden');
        out.textContent = 'Queued row -> ' + JSON.stringify({ email, plan, status: 'PENDING', ts: new Date().toLocaleTimeString() });
        console.log('GAS doPost payload:', { email, plan });
      });
    </script>
  </body>
</html>`,
      },
      {
        path: 'appsscript.json',
        updatedAt: ts,
        content: JSON.stringify(
          {
            timeZone: 'Asia/Bangkok',
            dependencies: {},
            exceptionLogging: 'STACKDRIVER',
            runtimeVersion: 'V8',
            webapp: {
              executeAs: 'USER_DEPLOYING',
              access: 'ANYONE_ANONYMOUS',
            },
          },
          null,
          2
        ),
      },
      {
        path: 'schema.sql',
        updatedAt: ts,
        content: `-- Reference SQL schema mirrored to Google Sheets
CREATE TABLE subscriptions (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  plan_tier TEXT CHECK (plan_tier IN ('MONTHLY', 'YEARLY')),
  status TEXT CHECK (status IN ('ACTIVE', 'PENDING', 'EXPIRED', 'SUSPENDED')),
  expires_at TIMESTAMP NOT NULL
);`,
      },
    ];
  }

  // Default: html-tailwind
  return [
    {
      path: 'index.html',
      updatedAt: ts,
      content: `<!doctype html>
<html lang="th">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${projectName}</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@500;600;700&display=swap" rel="stylesheet" />
    <link rel="stylesheet" href="styles.css" />
  </head>
  <body class="bg-[#0B0F17] text-slate-100 min-h-screen">
    <div class="max-w-4xl mx-auto px-6 py-10 space-y-8">
      <header class="flex items-center justify-between border-b border-slate-800 pb-5">
        <div class="flex items-center gap-3">
          <img src="assets/logo.svg" alt="Logo" class="w-8 h-8" />
          <span class="text-lg font-semibold tracking-tight">${projectName}</span>
        </div>
        <button id="refreshBtn" class="px-4 py-2 text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors">
          Sync Services
        </button>
      </header>

      <section class="grid md:grid-cols-2 gap-6 items-start">
        <div class="space-y-3">
          <h1 class="text-3xl font-bold tracking-tight leading-tight">
            ระบบจัดการงานและบริการอัตโนมัติ
          </h1>
          <p class="text-sm text-slate-400 leading-relaxed">
            สร้าง ปรับแต่ง และ Deploy ขึ้น Cloudflare Pages ได้ในคลิกเดียว พร้อมเชื่อมต่อ n8n Webhook และ Google Sheets Backend
          </p>
        </div>
        <div class="border border-slate-800 rounded-xl bg-slate-900/60 p-5 space-y-3">
          <div class="flex items-center justify-between text-xs text-slate-400">
            <span>Quick Order Calculator</span>
            <span id="statusText" class="text-emerald-400">Ready</span>
          </div>
          <div id="serviceList" class="divide-y divide-slate-800"></div>
          <div class="pt-3 border-t border-slate-800 flex items-center justify-between">
            <span class="text-sm text-slate-400">ยอดรวมประมาณการ</span>
            <span id="totalPrice" class="text-xl font-bold text-white tabular-nums">฿0</span>
          </div>
        </div>
      </section>
    </div>
    <script src="app.js"></script>
  </body>
</html>`,
    },
    {
      path: 'styles.css',
      updatedAt: ts,
      content: `body {
  font-family: 'Plus Jakarta Sans', 'Noto Sans Thai', sans-serif;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}`,
    },
    {
      path: 'app.js',
      updatedAt: ts,
      content: `const services = [
  { id: 'web', name: 'Web Main Landing + Cloudflare Pages', price: 1490, selected: true },
  { id: 'sheets', name: 'Google Sheets & Code.gs Auto-Sync', price: 890, selected: true },
  { id: 'n8n', name: 'n8n LINE / Telegram Notification Flow', price: 690, selected: false },
];

function render() {
  const list = document.getElementById('serviceList');
  const totalEl = document.getElementById('totalPrice');
  if (!list || !totalEl) return;

  list.innerHTML = '';
  let total = 0;

  services.forEach((item) => {
    if (item.selected) total += item.price;
    const row = document.createElement('label');
    row.className = 'flex items-center justify-between py-3 cursor-pointer gap-3';
    row.innerHTML = \`
      <span class="flex items-center gap-3 text-sm text-slate-200">
        <input type="checkbox" \${item.selected ? 'checked' : ''} class="w-4 h-4 accent-blue-500" />
        <span>\${item.name}</span>
      </span>
      <span class="text-sm font-medium text-slate-300 tabular-nums">฿\${item.price.toLocaleString()}</span>
    \`;
    row.querySelector('input').addEventListener('change', (e) => {
      item.selected = e.target.checked;
      console.log('Updated selection:', item.name, item.selected);
      render();
    });
    list.appendChild(row);
  });

  totalEl.textContent = '฿' + total.toLocaleString();
}

document.getElementById('refreshBtn')?.addEventListener('click', () => {
  const status = document.getElementById('statusText');
  if (status) status.textContent = 'Synced ' + new Date().toLocaleTimeString();
  console.info('Services synchronized with workspace');
});

render();`,
    },
    {
      path: 'data/services.json',
      updatedAt: ts,
      content: JSON.stringify(
        {
          currency: 'THB',
          region: 'Asia/Bangkok',
          items: [
            { id: 'web', title: 'Web Main Portal', price: 1490 },
            { id: 'sheets', title: 'Google Sheets Code.gs', price: 890 },
            { id: 'n8n', title: 'n8n Webhook Automation', price: 690 },
          ],
        },
        null,
        2
      ),
    },
    {
      path: 'assets/logo.svg',
      updatedAt: ts,
      content: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" fill="none">
  <rect width="40" height="40" rx="10" fill="#1D4ED8"/>
  <path d="M12 20L18 14L22 18L28 12" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M12 27H28" stroke="#93C5FD" stroke-width="2.4" stroke-linecap="round"/>
</svg>`,
    },
    {
      path: 'README.md',
      updatedAt: ts,
      content: `# ${projectName}

สร้างด้วย **OmniCode Studio** — รองรับการแก้ไขทุกไฟล์, Live Preview, และ 1-Click Auto-Deploy ไปยัง Cloudflare Pages ผ่าน GitHub REST API.
`,
    },
  ];
}

export function createInitialProjects(): Project[] {
  const ts = nowIso();
  return [
    {
      id: 'proj-web-main',
      name: 'web--main',
      template: 'html-tailwind',
      description: 'Public landing & service portal deployed to Cloudflare Pages',
      files: createTemplateFiles('html-tailwind', 'web--main'),
      activeFile: 'index.html',
      updatedAt: ts,
    },
    {
      id: 'proj-staff-main',
      name: 'staff-main',
      template: 'react-vite',
      description: 'Internal staff operations dashboard (React + Vite)',
      files: createTemplateFiles('react-vite', 'staff-main'),
      activeFile: 'src/App.tsx',
      updatedAt: ts,
    },
    {
      id: 'proj-gas-backend',
      name: 'sheets-code-gs',
      template: 'gas',
      description: 'Google Apps Script backend & Google Sheets ledger API',
      files: createTemplateFiles('gas', 'sheets-code-gs'),
      activeFile: 'Code.gs',
      updatedAt: ts,
    },
  ];
}

export function createInitialFlowNodes(): FlowNode[] {
  return [
    {
      id: 'node-web-main',
      label: 'Web Main',
      subtitle: 'web--main',
      category: 'frontend',
      x: 60,
      y: 70,
      url: 'https://web-main.pages.dev',
      endpointType: 'web',
      status: 'pending',
      notes: 'Primary customer-facing web app built in OmniCode Studio and deployed via Cloudflare Pages.',
    },
    {
      id: 'node-staff-main',
      label: 'Staff App',
      subtitle: 'staff-main',
      category: 'frontend',
      x: 60,
      y: 250,
      url: 'https://staff-main.pages.dev',
      endpointType: 'staff',
      status: 'pending',
      notes: 'Internal React + Vite console for staff operations and slip review.',
    },
    {
      id: 'node-gas',
      label: 'Google Sheets & Code.gs',
      subtitle: 'Apps Script Web App',
      category: 'backend',
      x: 380,
      y: 160,
      url: '',
      endpointType: 'gas',
      status: 'unlinked',
      notes: 'Receives order, member, and billing webhook payloads into Google Sheets.',
    },
    {
      id: 'node-ai-engine',
      label: 'AI Engine',
      subtitle: 'Colab / Gemini API',
      category: 'ai',
      x: 380,
      y: 350,
      url: '/api/health',
      endpointType: 'ai',
      status: 'connected',
      notes: 'Server-managed Gemini engine or custom Google Colab GPU endpoint for Copilot & code generation.',
    },
    {
      id: 'node-n8n-cf',
      label: 'n8n & Cloudflare Pages',
      subtitle: 'CI/CD + Automation Hub',
      category: 'automation',
      x: 700,
      y: 160,
      url: '',
      endpointType: 'n8n-cf',
      status: 'pending',
      notes: 'Receives GitHub commits to trigger Cloudflare Pages builds and runs n8n notification workflows.',
    },
    {
      id: 'node-wip-edge',
      label: 'Edge Cron Worker',
      subtitle: 'Multi-Sheet Auto Sync',
      category: 'automation',
      x: 700,
      y: 350,
      url: '',
      endpointType: 'wip',
      status: 'unlinked',
      notes: 'Scheduled Cloudflare Worker cron syncing billing renewals across Google Sheets.',
      isWip: true,
    },
  ];
}

export const INITIAL_FLOW_EDGES: FlowEdge[] = [
  { id: 'e1', from: 'node-web-main', to: 'node-gas', label: 'POST /orders' },
  { id: 'e2', from: 'node-staff-main', to: 'node-gas', label: 'Sheets Sync' },
  { id: 'e3', from: 'node-gas', to: 'node-n8n-cf', label: 'Webhook Event' },
  { id: 'e4', from: 'node-ai-engine', to: 'node-n8n-cf', label: 'Auto-Deploy' },
  { id: 'e5', from: 'node-n8n-cf', to: 'node-wip-edge', label: 'Cron Dispatch' },
];

export function createDemoSubscribers(): BillingSubscriber[] {
  const now = Date.now();
  const dayMs = 86400000;
  return [
    {
      id: 'sub-current-user',
      name: 'Workspace Owner Account',
      email: 'studio@omnicode.app',
      plan: 'YEARLY',
      amountThb: 2490,
      status: 'ACTIVE',
      expiresAt: new Date(now + 340 * dayMs).toISOString(),
      submittedAt: new Date(now - 25 * dayMs).toISOString(),
      referenceNote: 'Initial Yearly Activation',
      isCurrentUser: true,
    },
    {
      id: 'sub-002',
      name: 'Kittipong Chaiyaporn',
      email: 'kittipong@bkkstudio.co',
      plan: 'MONTHLY',
      amountThb: 290,
      status: 'PENDING',
      expiresAt: new Date(now + 30 * dayMs).toISOString(),
      submittedAt: new Date(now - 2 * 3600000).toISOString(),
      referenceNote: 'โอนผ่าน PromptPay 290.00 บาท เวลา 14:22',
      slipFileName: 'promptpay-slip-290.png',
    },
    {
      id: 'sub-003',
      name: 'Suda Rattanakul',
      email: 'suda.dev@chiangmai.io',
      plan: 'YEARLY',
      amountThb: 2490,
      status: 'ACTIVE',
      expiresAt: new Date(now + 214 * dayMs).toISOString(),
      submittedAt: new Date(now - 151 * dayMs).toISOString(),
      referenceNote: 'Yearly Best Value Plan',
    },
    {
      id: 'sub-004',
      name: 'Anan Wongsa',
      email: 'anan@agencyth.com',
      plan: 'MONTHLY',
      amountThb: 290,
      status: 'EXPIRED',
      expiresAt: new Date(now - 4 * dayMs).toISOString(),
      submittedAt: new Date(now - 34 * dayMs).toISOString(),
      referenceNote: 'Expired 4 days ago',
    },
  ];
}
