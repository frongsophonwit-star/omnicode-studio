import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Code2, Eye, GitFork } from 'lucide-react';
import {
  AiFileChange,
  BillingSubscriber,
  CenterTab,
  ChatMessage,
  ConsoleEntry,
  DeployRecord,
  DeployStepLog,
  FlowNode,
  Project,
  ProjectFile,
  ProjectTemplate,
  StudioSettings,
  SubscriptionPlanTier,
} from './types';
import {
  createDemoSubscribers,
  createInitialFlowNodes,
  createInitialProjects,
  createTemplateFiles,
  DEFAULT_SETTINGS,
  INITIAL_FLOW_EDGES,
} from './data/templates';
import { exportProjectToZip, importProjectFromZip } from './utils/zipUtils';
import { TopBar } from './components/TopBar';
import { FileExplorer } from './components/FileExplorer';
import { CodeEditor } from './components/CodeEditor';
import { LivePreview } from './components/LivePreview';
import { SystemFlowMap } from './components/SystemFlowMap';
import { AiCopilotPane } from './components/AiCopilotPane';
import { AutoDeployDrawer } from './components/AutoDeployDrawer';
import { SettingsModal } from './components/SettingsModal';
import { PlansModal } from './components/PlansModal';
import { OwnerBillingModal } from './components/OwnerBillingModal';
import { NewProjectModal } from './components/NewProjectModal';
import { ExpiryLockScreen, OwnerPinModal } from './components/OwnerGate';

const LS_KEYS = {
  projects: 'omnicode_projects_v1',
  activeProjectId: 'omnicode_active_project_v1',
  settings: 'omnicode_settings_v1',
  flowNodes: 'omnicode_flow_nodes_v1',
  deployHistory: 'omnicode_deploy_history_v1',
  subscribers: 'omnicode_subscribers_v1',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export default function App() {
  const [projects, setProjects] = useState<Project[]>(() => {
    const saved = readStorage<Project[] | null>(LS_KEYS.projects, null);
    return saved && saved.length > 0 ? saved : createInitialProjects();
  });

  const [activeProjectId, setActiveProjectId] = useState<string>(() => {
    const savedId = readStorage<string | null>(LS_KEYS.activeProjectId, null);
    return savedId || 'proj-web-main';
  });

  const [settings, setSettings] = useState<StudioSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...readStorage<Partial<StudioSettings>>(LS_KEYS.settings, {}),
  }));

  const [flowNodes, setFlowNodes] = useState<FlowNode[]>(() => {
    const saved = readStorage<FlowNode[] | null>(LS_KEYS.flowNodes, null);
    return saved && saved.length > 0 ? saved : createInitialFlowNodes();
  });

  const [deployHistory, setDeployHistory] = useState<DeployRecord[]>(() =>
    readStorage<DeployRecord[]>(LS_KEYS.deployHistory, [])
  );

  const [subscribers, setSubscribers] = useState<BillingSubscriber[]>(() => {
    const saved = readStorage<BillingSubscriber[] | null>(LS_KEYS.subscribers, null);
    return saved && saved.length > 0 ? saved : createDemoSubscribers();
  });

  const [centerTab, setCenterTab] = useState<CenterTab>('editor');
  const [ownerMode, setOwnerMode] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(new Date().toISOString());
  const [toast, setToast] = useState<{ text: string; tone: 'info' | 'success' | 'error' } | null>(
    null
  );

  // Modals & Drawers
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [deployDrawerOpen, setDeployDrawerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [plansOpen, setPlansOpen] = useState(false);
  const [ownerBillingOpen, setOwnerBillingOpen] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);

  // Live Preview Console
  const [consoleEntries, setConsoleEntries] = useState<ConsoleEntry[]>([]);

  // AI Copilot State (per-project chat history in memory)
  const [chatsByProject, setChatsByProject] = useState<Record<string, ChatMessage[]>>({});
  const [aiLoading, setAiLoading] = useState(false);
  const [autoQueue, setAutoQueue] = useState(true);
  const [queueProgress, setQueueProgress] = useState<{
    current: number;
    total: number;
    filePath: string;
  } | null>(null);
  const [rollbackSnapshot, setRollbackSnapshot] = useState<{
    projectId: string;
    files: ProjectFile[];
  } | null>(null);

  // Auto-Deploy Live State
  const [deploying, setDeploying] = useState(false);
  const [liveDeploySteps, setLiveDeploySteps] = useState<DeployStepLog[]>([]);

  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    setToast({ text, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4200);
  }, []);

  // Ensure activeProject always resolves
  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || projects[0],
    [projects, activeProjectId]
  );

  const activeFileObj = useMemo(
    () => activeProject.files.find((f) => f.path === activeProject.activeFile) || null,
    [activeProject]
  );

  const currentMessages = chatsByProject[activeProject.id] || [];

  // Visible subscribers based on Demo Data toggle
  const visibleSubscribers = useMemo(() => {
    if (settings.demoDataEnabled) return subscribers;
    return subscribers.filter(
      (s) => s.isCurrentUser || !['sub-002', 'sub-003', 'sub-004'].includes(s.id)
    );
  }, [subscribers, settings.demoDataEnabled]);

  const currentUserSubscription = useMemo(
    () => subscribers.find((s) => s.isCurrentUser) || null,
    [subscribers]
  );

  const isSubscriptionLocked = useMemo(() => {
    if (ownerMode || !currentUserSubscription) return false;
    if (currentUserSubscription.status === 'SUSPENDED') return true;
    if (currentUserSubscription.status === 'EXPIRED') return true;
    const expired = new Date(currentUserSubscription.expiresAt).getTime() < Date.now();
    return expired && currentUserSubscription.status !== 'PENDING';
  }, [ownerMode, currentUserSubscription]);

  const pendingBillingCount = useMemo(
    () => visibleSubscribers.filter((s) => s.status === 'PENDING').length,
    [visibleSubscribers]
  );

  // Persist to localStorage
  useEffect(() => {
    if (writeStorage(LS_KEYS.projects, projects)) {
      setLastSavedAt(new Date().toISOString());
    }
  }, [projects]);

  useEffect(() => {
    writeStorage(LS_KEYS.activeProjectId, activeProjectId);
  }, [activeProjectId]);

  useEffect(() => {
    writeStorage(LS_KEYS.settings, settings);
  }, [settings]);

  useEffect(() => {
    writeStorage(LS_KEYS.flowNodes, flowNodes);
  }, [flowNodes]);

  useEffect(() => {
    writeStorage(LS_KEYS.deployHistory, deployHistory);
  }, [deployHistory]);

  useEffect(() => {
    writeStorage(LS_KEYS.subscribers, subscribers);
  }, [subscribers]);

  // Project mutations
  const mutateActiveProject = useCallback(
    (updater: (proj: Project) => Project) => {
      setProjects((prev) =>
        prev.map((p) => (p.id === activeProject.id ? updater(p) : p))
      );
    },
    [activeProject.id]
  );

  const handleSelectFile = useCallback(
    (path: string) => {
      mutateActiveProject((p) => ({ ...p, activeFile: path }));
      setCenterTab('editor');
    },
    [mutateActiveProject]
  );

  const handleChangeFileContent = useCallback(
    (path: string, newContent: string) => {
      const ts = new Date().toISOString();
      mutateActiveProject((p) => ({
        ...p,
        updatedAt: ts,
        files: p.files.map((f) => (f.path === path ? { ...f, content: newContent, updatedAt: ts } : f)),
      }));
    },
    [mutateActiveProject]
  );

  const handleCreateFile = useCallback(
    (path: string, initialContent = '', isBinary = false, mimeType?: string) => {
      const ts = new Date().toISOString();
      mutateActiveProject((p) => ({
        ...p,
        updatedAt: ts,
        activeFile: path,
        files: [
          ...p.files.filter((f) => f.path !== path),
          { path, content: initialContent, isBinary, mimeType, updatedAt: ts },
        ],
      }));
      setCenterTab('editor');
      showToast(`Created ${path}`, 'success');
    },
    [mutateActiveProject, showToast]
  );

  const handleRenameFile = useCallback(
    (oldPath: string, newPath: string) => {
      const ts = new Date().toISOString();
      mutateActiveProject((p) => ({
        ...p,
        updatedAt: ts,
        activeFile: p.activeFile === oldPath ? newPath : p.activeFile,
        files: p.files.map((f) => (f.path === oldPath ? { ...f, path: newPath, updatedAt: ts } : f)),
      }));
      showToast(`Renamed to ${newPath}`, 'info');
    },
    [mutateActiveProject, showToast]
  );

  const handleDeleteFile = useCallback(
    (path: string) => {
      mutateActiveProject((p) => {
        const nextFiles = p.files.filter((f) => f.path !== path);
        return {
          ...p,
          updatedAt: new Date().toISOString(),
          files: nextFiles,
          activeFile: p.activeFile === path ? nextFiles[0]?.path || null : p.activeFile,
        };
      });
      showToast(`Deleted ${path}`, 'info');
    },
    [mutateActiveProject, showToast]
  );

  const handleCreateProject = useCallback(
    (name: string, template: ProjectTemplate, description: string) => {
      const files = createTemplateFiles(template, name);
      const id = `proj-${Date.now()}`;
      const nextProj: Project = {
        id,
        name,
        template,
        description,
        files,
        activeFile: files[0]?.path || null,
        updatedAt: new Date().toISOString(),
      };
      setProjects((prev) => [nextProj, ...prev]);
      setActiveProjectId(id);
      setConsoleEntries([]);
      setCenterTab('editor');
      showToast(`Created project "${name}"`, 'success');
    },
    [showToast]
  );

  // .ZIP Upload & Export
  const handleUploadZip = useCallback(
    async (file: File) => {
      try {
        const { projectName, files, skippedCount } = await importProjectFromZip(file);
        if (files.length === 0) {
          showToast('ZIP archive contained no importable files.', 'error');
          return;
        }
        const detectedTemplate: ProjectTemplate = files.some((f) => f.path.endsWith('.gs'))
          ? 'gas'
          : files.some((f) => f.path.endsWith('.tsx') || f.path.endsWith('.jsx'))
            ? 'react-vite'
            : 'html-tailwind';

        const id = `proj-zip-${Date.now()}`;
        const preferredFile =
          files.find((f) => f.path === 'index.html' || f.path === 'src/App.tsx' || f.path === 'Code.gs')
            ?.path ||
          files.find((f) => !f.isBinary)?.path ||
          files[0].path;

        const imported: Project = {
          id,
          name: projectName,
          template: detectedTemplate,
          description: `Imported from ${file.name}`,
          files,
          activeFile: preferredFile,
          updatedAt: new Date().toISOString(),
        };

        setProjects((prev) => [imported, ...prev]);
        setActiveProjectId(id);
        setCenterTab('editor');
        showToast(
          `Imported "${projectName}" (${files.length} files${skippedCount > 0 ? `, skipped ${skippedCount} ignored` : ''})`,
          'success'
        );
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to parse .ZIP file', 'error');
      }
    },
    [showToast]
  );

  const handleExportZip = useCallback(async () => {
    try {
      await exportProjectToZip(activeProject.name, activeProject.files);
      showToast(`Exported ${activeProject.name}.zip (${activeProject.files.length} files)`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Export .ZIP failed', 'error');
    }
  }, [activeProject, showToast]);

  // Auto-Deploy Engine
  const runAutoDeploy = useCallback(
    async (
      method: 'github-cloudflare' | 'colab-cloudflare',
      commitMessage: string,
      overrideFiles?: ProjectFile[]
    ) => {
      const filesToDeploy = overrideFiles || activeProject.files;
      setDeploying(true);
      setLiveDeploySteps([
        {
          label:
            method === 'github-cloudflare'
              ? 'Connecting to GitHub REST API'
              : 'Connecting to Colab /deploy_cloudflare',
          status: 'running',
          detail: `Preparing ${filesToDeploy.length} files from ${activeProject.name}...`,
          timestamp: new Date().toISOString(),
        },
      ]);

      try {
        if (method === 'github-cloudflare') {
          const res = await fetch('/api/deploy/github', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              token: settings.githubToken,
              repo: settings.githubRepo,
              branch: settings.githubBranch || 'main',
              commitMessage,
              files: filesToDeploy,
              cloudflareDeployHook: settings.cloudflareDeployHook,
            }),
          });
          const data = await res.json();
          const steps: DeployStepLog[] = Array.isArray(data.steps) ? data.steps : [];
          setLiveDeploySteps(steps);

          const record: DeployRecord = {
            id: `dep-${Date.now()}`,
            projectId: activeProject.id,
            projectName: activeProject.name,
            method,
            target: settings.githubRepo || 'github',
            branch: settings.githubBranch || 'main',
            status: res.ok ? 'success' : 'failed',
            commitSha: data.commitSha,
            commitUrl: data.commitUrl,
            fileCount: filesToDeploy.length,
            createdAt: new Date().toISOString(),
            steps,
            error: res.ok ? undefined : data.error || 'Deploy failed',
          };
          setDeployHistory((prev) => [record, ...prev].slice(0, 25));

          if (!res.ok) {
            throw new Error(data.error || 'GitHub Auto-Deploy failed');
          }
          showToast(
            `Pushed ${filesToDeploy.length} files to ${data.repo}@${data.branch} — Cloudflare Pages triggered`,
            'success'
          );
        } else {
          const res = await fetch('/api/deploy/colab', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              colabEndpoint: settings.colabEndpoint,
              projectName: activeProject.name,
              cloudflareAccountId: settings.cloudflareAccountId,
              cloudflareProjectName: settings.cloudflareProjectName,
              files: filesToDeploy,
            }),
          });
          const data = await res.json();
          const step: DeployStepLog = {
            label: 'Colab /deploy_cloudflare',
            status: res.ok ? 'done' : 'error',
            detail: res.ok ? JSON.stringify(data.result).slice(0, 180) : data.error || 'Failed',
            timestamp: new Date().toISOString(),
          };
          setLiveDeploySteps([step]);

          const record: DeployRecord = {
            id: `dep-${Date.now()}`,
            projectId: activeProject.id,
            projectName: activeProject.name,
            method,
            target: `${settings.colabEndpoint}/deploy_cloudflare`,
            status: res.ok ? 'success' : 'failed',
            fileCount: filesToDeploy.length,
            createdAt: new Date().toISOString(),
            steps: [step],
            error: res.ok ? undefined : data.error,
          };
          setDeployHistory((prev) => [record, ...prev].slice(0, 25));
          if (!res.ok) throw new Error(data.error || 'Colab deploy failed');
          showToast('Colab Cloudflare Pages deploy completed', 'success');
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Auto-Deploy failed', 'error');
      } finally {
        setDeploying(false);
      }
    },
    [activeProject, settings, showToast]
  );

  // Safe Sequential Multi-File Auto-Queue Apply
  const applyAiFilesSequentially = useCallback(
    async (messageId: string, changes: AiFileChange[]) => {
      if (changes.length === 0) return;

      // Save rollback snapshot
      const snapshotFiles = activeProject.files.map((f) => ({ ...f }));
      setRollbackSnapshot({ projectId: activeProject.id, files: snapshotFiles });

      let workingFiles = [...snapshotFiles];
      let lastTouchedPath = activeProject.activeFile;

      for (let i = 0; i < changes.length; i++) {
        const change = changes[i];
        const cleanPath = change.path.replace(/^\/+/, '');
        setQueueProgress({ current: i + 1, total: changes.length, filePath: cleanPath });

        await new Promise((r) => setTimeout(r, 150));

        const ts = new Date().toISOString();
        if (change.action === 'delete') {
          workingFiles = workingFiles.filter((f) => f.path !== cleanPath);
        } else {
          const exists = workingFiles.some((f) => f.path === cleanPath);
          if (exists) {
            workingFiles = workingFiles.map((f) =>
              f.path === cleanPath
                ? { ...f, content: change.content, isBinary: false, updatedAt: ts }
                : f
            );
          } else {
            workingFiles = [
              ...workingFiles,
              { path: cleanPath, content: change.content, isBinary: false, updatedAt: ts },
            ];
          }
          lastTouchedPath = cleanPath;
        }

        const updatedSnapshot = [...workingFiles];
        const targetActive = lastTouchedPath;
        setProjects((prev) =>
          prev.map((p) =>
            p.id === activeProject.id
              ? {
                  ...p,
                  files: updatedSnapshot,
                  activeFile: targetActive || updatedSnapshot[0]?.path || null,
                  updatedAt: ts,
                }
              : p
          )
        );
      }

      setQueueProgress(null);
      setChatsByProject((prev) => ({
        ...prev,
        [activeProject.id]: (prev[activeProject.id] || []).map((m) =>
          m.id === messageId ? { ...m, applied: true } : m
        ),
      }));

      showToast(`Applied ${changes.length} file change(s) safely via Auto-Queue`, 'success');

      // Optional Auto-Deploy after AI finishes editing
      if (settings.autoDeployAfterAi) {
        if (settings.githubToken.trim() && settings.githubRepo.trim()) {
          setDeployDrawerOpen(true);
          runAutoDeploy(
            'github-cloudflare',
            `${settings.githubCommitPrefix || 'deploy(omnicode):'} AI update (${changes.length} files)`,
            workingFiles
          );
        } else if (settings.colabEndpoint.trim()) {
          setDeployDrawerOpen(true);
          runAutoDeploy('colab-cloudflare', 'AI Auto-Deploy', workingFiles);
        }
      }
    },
    [activeProject, runAutoDeploy, settings, showToast]
  );

  const handleRollbackLastBatch = useCallback(() => {
    if (!rollbackSnapshot || rollbackSnapshot.projectId !== activeProject.id) return;
    mutateActiveProject((p) => ({
      ...p,
      files: rollbackSnapshot.files,
      activeFile: rollbackSnapshot.files[0]?.path || null,
      updatedAt: new Date().toISOString(),
    }));
    setRollbackSnapshot(null);
    showToast('Rolled back last AI file batch', 'info');
  }, [activeProject.id, mutateActiveProject, rollbackSnapshot, showToast]);

  // AI Copilot Chat Send
  const handleSendAiPrompt = useCallback(
    async (prompt: string) => {
      const userMsg: ChatMessage = {
        id: `msg-u-${Date.now()}`,
        role: 'user',
        content: prompt,
        timestamp: new Date().toISOString(),
      };

      const prevHistory = chatsByProject[activeProject.id] || [];
      setChatsByProject((prev) => ({
        ...prev,
        [activeProject.id]: [...prevHistory, userMsg],
      }));
      setAiLoading(true);

      try {
        const recentErrors = consoleEntries
          .filter((e) => e.level === 'error')
          .map((e) => e.message);

        const res = await fetch('/api/ai/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt,
            history: prevHistory.map((m) => ({ role: m.role, content: m.content })),
            files: activeProject.files,
            activeFile: activeProject.activeFile,
            projectType: activeProject.template,
            colabEndpoint: settings.colabEndpoint,
            useColab: settings.aiEngine === 'colab',
            consoleErrors: recentErrors,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || `Request failed (HTTP ${res.status})`);
        }

        const assistantId = `msg-a-${Date.now()}`;
        const proposedFiles: AiFileChange[] = Array.isArray(data.files) ? data.files : [];
        const assistantMsg: ChatMessage = {
          id: assistantId,
          role: 'assistant',
          content: data.reply || 'Completed analysis.',
          timestamp: new Date().toISOString(),
          thinkingSteps: Array.isArray(data.thinkingSteps) ? data.thinkingSteps : [],
          executionPlan: Array.isArray(data.executionPlan) ? data.executionPlan : [],
          files: proposedFiles,
          applied: false,
          engine: data.engine || settings.aiEngine,
        };

        setChatsByProject((prev) => ({
          ...prev,
          [activeProject.id]: [...(prev[activeProject.id] || []), assistantMsg],
        }));

        if (autoQueue && proposedFiles.length > 0) {
          await applyAiFilesSequentially(assistantId, proposedFiles);
        }
      } catch (err) {
        const errMsg: ChatMessage = {
          id: `msg-e-${Date.now()}`,
          role: 'assistant',
          content: '',
          error: err instanceof Error ? err.message : 'AI Copilot request failed',
          timestamp: new Date().toISOString(),
        };
        setChatsByProject((prev) => ({
          ...prev,
          [activeProject.id]: [...(prev[activeProject.id] || []), errMsg],
        }));
      } finally {
        setAiLoading(false);
      }
    },
    [
      activeProject,
      applyAiFilesSequentially,
      autoQueue,
      chatsByProject,
      consoleEntries,
      settings,
    ]
  );

  // System Flow (n8n Map) handlers
  const handleUpdateFlowNode = useCallback((nodeId: string, patch: Partial<FlowNode>) => {
    setFlowNodes((prev) => prev.map((n) => (n.id === nodeId ? { ...n, ...patch } : n)));
  }, []);

  const handleSyncFlowUrlToSettings = useCallback(
    (endpointType: FlowNode['endpointType'], url: string) => {
      if (endpointType === 'gas') {
        setSettings((prev) => ({ ...prev, gasWebAppUrl: url }));
      } else if (endpointType === 'n8n-cf') {
        setSettings((prev) => ({ ...prev, n8nWebhookUrl: url }));
      } else if (endpointType === 'ai' && url.startsWith('http')) {
        setSettings((prev) => ({ ...prev, colabEndpoint: url }));
      }
    },
    []
  );

  const handleSaveSettings = useCallback(
    (next: StudioSettings) => {
      setSettings(next);
      // Reflect updated URLs into System Flow nodes automatically
      setFlowNodes((prev) =>
        prev.map((node) => {
          if (node.endpointType === 'gas' && next.gasWebAppUrl) {
            return {
              ...node,
              url: next.gasWebAppUrl,
              status: node.status === 'unlinked' ? 'pending' : node.status,
            };
          }
          if (node.endpointType === 'n8n-cf' && next.n8nWebhookUrl) {
            return {
              ...node,
              url: next.n8nWebhookUrl,
              status: node.status === 'unlinked' ? 'pending' : node.status,
            };
          }
          if (node.endpointType === 'ai') {
            return {
              ...node,
              url: next.aiEngine === 'colab' && next.colabEndpoint ? next.colabEndpoint : '/api/health',
              status: next.aiEngine === 'gemini' ? 'connected' : node.status,
            };
          }
          return node;
        })
      );
      showToast('Settings saved to localStorage', 'success');
    },
    [showToast]
  );

  // Subscription & Owner Billing Handlers
  const handleSubmitSlip = useCallback(
    (payload: {
      name: string;
      email: string;
      plan: SubscriptionPlanTier;
      amountThb: number;
      referenceNote: string;
      slipDataUrl: string;
      slipFileName: string;
    }) => {
      const now = new Date().toISOString();
      const days = payload.plan === 'YEARLY' ? 365 : 30;
      const newOrder: BillingSubscriber = {
        id: `sub-${Date.now()}`,
        name: payload.name,
        email: payload.email,
        plan: payload.plan,
        amountThb: payload.amountThb,
        status: 'PENDING',
        expiresAt: new Date(Date.now() + days * 86400000).toISOString(),
        submittedAt: now,
        referenceNote: payload.referenceNote,
        slipDataUrl: payload.slipDataUrl,
        slipFileName: payload.slipFileName,
        isCurrentUser: payload.email === currentUserSubscription?.email,
      };
      setSubscribers((prev) => [newOrder, ...prev]);
      showToast('Payment slip submitted as PENDING in Owner Billing', 'success');
    },
    [currentUserSubscription, showToast]
  );

  const handleApproveSubscriber = useCallback(
    (id: string, days: 30 | 365) => {
      const now = Date.now();
      setSubscribers((prev) =>
        prev.map((s) => {
          if (s.id !== id) return s;
          const base = Math.max(now, new Date(s.expiresAt).getTime());
          return {
            ...s,
            status: 'ACTIVE',
            plan: days === 365 ? 'YEARLY' : 'MONTHLY',
            amountThb: days === 365 ? 2490 : 290,
            expiresAt: new Date(base + days * 86400000).toISOString(),
          };
        })
      );
      showToast(`Approved +${days} days`, 'success');
    },
    [showToast]
  );

  const handleSwitchPlan = useCallback(
    (id: string) => {
      setSubscribers((prev) =>
        prev.map((s) => {
          if (s.id !== id) return s;
          const nextPlan: SubscriptionPlanTier = s.plan === 'MONTHLY' ? 'YEARLY' : 'MONTHLY';
          return {
            ...s,
            plan: nextPlan,
            amountThb: nextPlan === 'YEARLY' ? 2490 : 290,
          };
        })
      );
      showToast('Switched subscriber plan tier', 'info');
    },
    [showToast]
  );

  const handleToggleSuspend = useCallback(
    (id: string) => {
      setSubscribers((prev) =>
        prev.map((s) => {
          if (s.id !== id) return s;
          return { ...s, status: s.status === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED' };
        })
      );
      showToast('Updated subscriber suspension status', 'info');
    },
    [showToast]
  );

  const handleSimulateExpiry = useCallback(
    (id: string) => {
      setSubscribers((prev) =>
        prev.map((s) =>
          s.id === id
            ? { ...s, status: 'EXPIRED', expiresAt: new Date(Date.now() - 86400000).toISOString() }
            : s
        )
      );
      showToast('Workspace subscription expired — turn off Owner Mode to view Lock Screen', 'info');
    },
    [showToast]
  );

  const handleToggleOwnerMode = useCallback(() => {
    if (ownerMode) {
      setOwnerMode(false);
      showToast('Owner Mode locked', 'info');
    } else {
      setPinModalOpen(true);
    }
  }, [ownerMode, showToast]);

  return (
    <div className="h-screen w-screen flex flex-col bg-[#0B0F17] text-slate-100 overflow-hidden">
      {/* Top Bar */}
      <TopBar
        projects={projects}
        activeProject={activeProject}
        ownerMode={ownerMode}
        pendingBillingCount={pendingBillingCount}
        onSelectProject={(id) => {
          setActiveProjectId(id);
          setConsoleEntries([]);
        }}
        onOpenNewProject={() => setNewProjectOpen(true)}
        onUploadZip={handleUploadZip}
        onExportZip={handleExportZip}
        onOpenDeploy={() => setDeployDrawerOpen(true)}
        onOpenPlans={() => setPlansOpen(true)}
        onOpenOwnerBilling={() => setOwnerBillingOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onToggleOwnerMode={handleToggleOwnerMode}
      />

      {/* 3-Pane Studio Workspace */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Pane: File Explorer */}
        <FileExplorer
          files={activeProject.files}
          activeFile={activeProject.activeFile}
          onSelectFile={handleSelectFile}
          onCreateFile={handleCreateFile}
          onRenameFile={handleRenameFile}
          onDeleteFile={handleDeleteFile}
        />

        {/* Center Pane: 3-Tab Studio (Code Editor / Live Preview / System Flow n8n) */}
        <main className="flex-1 flex flex-col min-w-0 bg-[#0B0F17] overflow-hidden">
          {/* Center Tabs Bar */}
          <div className="h-10 px-3 bg-[#0E131F] border-b border-slate-800/90 flex items-center justify-between gap-2 shrink-0 select-none">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setCenterTab('editor')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  centerTab === 'editor'
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                }`}
              >
                <Code2 className="w-3.5 h-3.5 text-blue-400" />
                <span>Code Editor</span>
              </button>

              <button
                type="button"
                onClick={() => setCenterTab('preview')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  centerTab === 'preview'
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                }`}
              >
                <Eye className="w-3.5 h-3.5 text-emerald-400" />
                <span>Live Preview</span>
              </button>

              <button
                type="button"
                onClick={() => setCenterTab('flow')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  centerTab === 'flow'
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                }`}
              >
                <GitFork className="w-3.5 h-3.5 text-amber-400" />
                <span>System Flow (n8n)</span>
              </button>
            </div>

            {/* Owner-Only WIP indicator — hidden completely from public visitors */}
            {ownerMode && (
              <div className="hidden lg:flex items-center gap-2 text-[11px] text-amber-300 whitespace-nowrap">
                <span>Owner Mode Active</span>
                <span className="text-slate-600" aria-hidden="true">
                  ·
                </span>
                <span>In Progress · กำลังพัฒนาระบบ</span>
              </div>
            )}
          </div>

          {/* Center Pane Viewport */}
          {centerTab === 'editor' && (
            <CodeEditor
              file={activeFileObj}
              settings={settings}
              lastSavedAt={lastSavedAt}
              onChangeContent={handleChangeFileContent}
            />
          )}

          {centerTab === 'preview' && (
            <LivePreview
              project={activeProject}
              consoleEntries={consoleEntries}
              onAddConsoleEntry={(entry) =>
                setConsoleEntries((prev) => [...prev.slice(-99), entry])
              }
              onClearConsole={() => setConsoleEntries([])}
              onSendErrorsToAi={(errors) => {
                handleSendAiPrompt(
                  `ช่วยแก้ runtime error ที่เกิดขึ้นใน Live Preview ดังนี้:\n${errors.join('\n')}`
                );
              }}
            />
          )}

          {centerTab === 'flow' && (
            <SystemFlowMap
              nodes={flowNodes}
              edges={INITIAL_FLOW_EDGES}
              settings={settings}
              ownerMode={ownerMode}
              onUpdateNode={handleUpdateFlowNode}
              onResetLayout={() => setFlowNodes(createInitialFlowNodes())}
              onSyncUrlToSettings={handleSyncFlowUrlToSettings}
            />
          )}
        </main>

        {/* Right Pane: AI Copilot Chat */}
        <AiCopilotPane
          messages={currentMessages}
          loading={aiLoading}
          autoQueue={autoQueue}
          queueProgress={queueProgress}
          canRollback={Boolean(rollbackSnapshot && rollbackSnapshot.projectId === activeProject.id)}
          settings={settings}
          onToggleAutoQueue={setAutoQueue}
          onSendPrompt={handleSendAiPrompt}
          onApplyFiles={applyAiFilesSequentially}
          onRollbackLastBatch={handleRollbackLastBatch}
          onSelectFile={handleSelectFile}
          onClearChat={() =>
            setChatsByProject((prev) => ({ ...prev, [activeProject.id]: [] }))
          }
        />
      </div>

      {/* Drawers & Modals */}
      <NewProjectModal
        open={newProjectOpen}
        onClose={() => setNewProjectOpen(false)}
        onCreate={handleCreateProject}
      />

      <AutoDeployDrawer
        open={deployDrawerOpen}
        project={activeProject}
        settings={settings}
        ownerMode={ownerMode}
        deploying={deploying}
        liveSteps={liveDeploySteps}
        history={deployHistory}
        onClose={() => setDeployDrawerOpen(false)}
        onDeploy={(method, msg) => runAutoDeploy(method, msg)}
        onToggleAutoDeployAfterAi={(value) =>
          setSettings((prev) => ({ ...prev, autoDeployAfterAi: value }))
        }
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        onClose={() => setSettingsOpen(false)}
        onSave={handleSaveSettings}
      />

      <PlansModal
        open={plansOpen}
        settings={settings}
        currentSubscription={currentUserSubscription}
        onClose={() => setPlansOpen(false)}
        onSubmitSlip={handleSubmitSlip}
      />

      <OwnerBillingModal
        open={ownerBillingOpen}
        ownerMode={ownerMode}
        subscribers={visibleSubscribers}
        onClose={() => setOwnerBillingOpen(false)}
        onRequestOwnerUnlock={() => setPinModalOpen(true)}
        onApprove={handleApproveSubscriber}
        onSwitchPlan={handleSwitchPlan}
        onToggleSuspend={handleToggleSuspend}
        onSimulateExpiry={handleSimulateExpiry}
      />

      <OwnerPinModal
        open={pinModalOpen}
        expectedPin={settings.ownerPin}
        expectedSecret={settings.ownerSecretKey}
        onClose={() => setPinModalOpen(false)}
        onUnlock={() => {
          setOwnerMode(true);
          showToast('Owner Mode unlocked', 'success');
        }}
      />

      {/* Subscription Expiry Lock Screen */}
      {isSubscriptionLocked && currentUserSubscription && (
        <ExpiryLockScreen
          subscription={currentUserSubscription}
          onOpenPlans={() => setPlansOpen(true)}
          onUnlockOwner={() => setPinModalOpen(true)}
        />
      )}

      {/* Subtle Toast Feedback */}
      {toast && (
        <div
          className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-70 px-4 py-2 rounded-lg text-xs font-medium border shadow-xl transition-opacity ${
            toast.tone === 'success'
              ? 'bg-emerald-950/95 border-emerald-500/40 text-emerald-200'
              : toast.tone === 'error'
                ? 'bg-red-950/95 border-red-500/40 text-red-200'
                : 'bg-[#121826]/95 border-slate-700 text-slate-200'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
