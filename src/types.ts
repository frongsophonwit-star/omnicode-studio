export type ProjectTemplate = 'html-tailwind' | 'react-vite' | 'gas';

export type CenterTab = 'editor' | 'preview' | 'flow';

export interface ProjectFile {
  path: string;
  content: string;
  isBinary?: boolean;
  mimeType?: string;
  updatedAt: string;
}

export interface Project {
  id: string;
  name: string;
  template: ProjectTemplate;
  description: string;
  files: ProjectFile[];
  activeFile: string | null;
  updatedAt: string;
}

export interface StudioSettings {
  aiEngine: 'gemini' | 'colab';
  colabEndpoint: string;
  githubToken: string;
  githubRepo: string;
  githubBranch: string;
  githubCommitPrefix: string;
  cloudflareAccountId: string;
  cloudflareProjectName: string;
  cloudflareDeployHook: string;
  gasWebAppUrl: string;
  n8nWebhookUrl: string;
  ownerSecretKey: string;
  ownerPin: string;
  autoDeployAfterAi: boolean;
  demoDataEnabled: boolean;
  promptPayId: string;
  promptPayName: string;
}

export type FlowNodeStatus = 'connected' | 'pending' | 'unlinked';

export interface FlowNode {
  id: string;
  label: string;
  subtitle: string;
  category: 'frontend' | 'backend' | 'ai' | 'automation';
  x: number;
  y: number;
  url: string;
  endpointType: 'web' | 'staff' | 'gas' | 'ai' | 'n8n-cf' | 'wip';
  status: FlowNodeStatus;
  lastCheckedAt?: string;
  lastLatencyMs?: number;
  lastHttpStatus?: number;
  notes: string;
  isWip?: boolean;
}

export interface FlowEdge {
  id: string;
  from: string;
  to: string;
  label: string;
}

export interface AiFileChange {
  path: string;
  action: 'create' | 'update' | 'delete';
  content: string;
  summary: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  thinkingSteps?: string[];
  executionPlan?: string[];
  files?: AiFileChange[];
  applied?: boolean;
  engine?: 'gemini' | 'colab';
  error?: string;
}

export interface DeployStepLog {
  label: string;
  status: 'running' | 'done' | 'error';
  detail: string;
  timestamp: string;
}

export interface DeployRecord {
  id: string;
  projectId: string;
  projectName: string;
  method: 'github-cloudflare' | 'colab-cloudflare';
  target: string;
  branch?: string;
  status: 'success' | 'failed';
  commitSha?: string;
  commitUrl?: string;
  fileCount: number;
  createdAt: string;
  steps: DeployStepLog[];
  error?: string;
}

export type SubscriptionPlanTier = 'MONTHLY' | 'YEARLY';
export type SubscriptionStatus = 'ACTIVE' | 'PENDING' | 'EXPIRED' | 'SUSPENDED';

export interface BillingSubscriber {
  id: string;
  name: string;
  email: string;
  plan: SubscriptionPlanTier;
  amountThb: number;
  status: SubscriptionStatus;
  expiresAt: string;
  submittedAt: string;
  slipDataUrl?: string;
  slipFileName?: string;
  referenceNote?: string;
  isCurrentUser?: boolean;
}

export interface ConsoleEntry {
  id: string;
  level: 'log' | 'info' | 'warn' | 'error';
  message: string;
  timestamp: string;
}
