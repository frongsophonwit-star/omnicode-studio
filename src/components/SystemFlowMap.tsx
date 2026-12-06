import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  Bot,
  Cloud,
  Database,
  Globe,
  Loader2,
  RefreshCw,
  RotateCcw,
  Save,
  Server,
  Workflow,
  X,
} from 'lucide-react';
import { FlowEdge, FlowNode, FlowNodeStatus, StudioSettings } from '../types';

interface SystemFlowMapProps {
  nodes: FlowNode[];
  edges: FlowEdge[];
  settings: StudioSettings;
  ownerMode: boolean;
  onUpdateNode: (nodeId: string, patch: Partial<FlowNode>) => void;
  onResetLayout: () => void;
  onSyncUrlToSettings: (endpointType: FlowNode['endpointType'], url: string) => void;
}

const NODE_WIDTH = 228;
const NODE_HEIGHT = 96;

function statusLabel(status: FlowNodeStatus): { text: string; colorClass: string } {
  if (status === 'connected') {
    return { text: 'Connected', colorClass: 'text-emerald-400' };
  }
  if (status === 'pending') {
    return { text: 'Pending Setup', colorClass: 'text-amber-400' };
  }
  return { text: 'Not Linked', colorClass: 'text-slate-500' };
}

function getNodeIcon(endpointType: FlowNode['endpointType']) {
  switch (endpointType) {
    case 'web':
      return <Globe className="w-4 h-4 text-blue-400" />;
    case 'staff':
      return <Server className="w-4 h-4 text-indigo-400" />;
    case 'gas':
      return <Database className="w-4 h-4 text-emerald-400" />;
    case 'ai':
      return <Bot className="w-4 h-4 text-sky-400" />;
    case 'n8n-cf':
      return <Cloud className="w-4 h-4 text-amber-400" />;
    default:
      return <Workflow className="w-4 h-4 text-slate-400" />;
  }
}

export const SystemFlowMap: React.FC<SystemFlowMapProps> = ({
  nodes,
  edges,
  settings,
  ownerMode,
  onUpdateNode,
  onResetLayout,
  onSyncUrlToSettings,
}) => {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [testingNodeIds, setTestingNodeIds] = useState<Record<string, boolean>>({});
  const [draftUrl, setDraftUrl] = useState('');
  const [draftNotes, setDraftNotes] = useState('');
  const [testFeedback, setTestFeedback] = useState<string | null>(null);

  const canvasRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef<{
    nodeId: string;
    offsetX: number;
    offsetY: number;
  } | null>(null);

  // Filter out WIP nodes for public visitors (strict Owner-Only visibility)
  const visibleNodes = useMemo(
    () => nodes.filter((n) => !n.isWip || ownerMode),
    [nodes, ownerMode]
  );

  const visibleNodeMap = useMemo(() => {
    const map = new Map<string, FlowNode>();
    visibleNodes.forEach((n) => map.set(n.id, n));
    return map;
  }, [visibleNodes]);

  const visibleEdges = useMemo(
    () => edges.filter((e) => visibleNodeMap.has(e.from) && visibleNodeMap.has(e.to)),
    [edges, visibleNodeMap]
  );

  const selectedNode = useMemo(
    () => visibleNodes.find((n) => n.id === selectedNodeId) || null,
    [visibleNodes, selectedNodeId]
  );

  const selectNode = (node: FlowNode) => {
    setSelectedNodeId(node.id);
    setDraftUrl(node.url);
    setDraftNotes(node.notes);
    setTestFeedback(null);
  };

  const handlePointerDown = (node: FlowNode, e: React.PointerEvent) => {
    e.stopPropagation();
    selectNode(node);
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    dragStateRef.current = {
      nodeId: node.id,
      offsetX: e.clientX - rect.left - node.x,
      offsetY: e.clientY - rect.top - node.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const drag = dragStateRef.current;
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!drag || !rect) return;
    const nextX = Math.max(16, Math.round(e.clientX - rect.left - drag.offsetX));
    const nextY = Math.max(16, Math.round(e.clientY - rect.top - drag.offsetY));
    onUpdateNode(drag.nodeId, { x: nextX, y: nextY });
  };

  const handlePointerUp = () => {
    dragStateRef.current = null;
  };

  const testNodeConnection = async (node: FlowNode, overrideUrl?: string) => {
    const targetUrl = (overrideUrl !== undefined ? overrideUrl : node.url).trim();
    setTestingNodeIds((prev) => ({ ...prev, [node.id]: true }));
    setTestFeedback(null);

    try {
      // Built-in Gemini API engine tests local /api/health
      if (node.endpointType === 'ai' && (!targetUrl || targetUrl === '/api/health' || settings.aiEngine === 'gemini')) {
        const start = performance.now();
        const res = await fetch('/api/health');
        const data = await res.json();
        const latencyMs = Math.round(performance.now() - start);
        const status: FlowNodeStatus = data.ok && data.geminiConfigured ? 'connected' : 'pending';
        onUpdateNode(node.id, {
          status,
          lastCheckedAt: new Date().toLocaleTimeString(),
          lastLatencyMs: latencyMs,
          lastHttpStatus: res.status,
        });
        setTestFeedback(
          data.geminiConfigured
            ? `Gemini Server Engine online (${latencyMs} ms)`
            : 'Server reachable, awaiting GEMINI_API_KEY or Colab URL'
        );
        return;
      }

      if (!targetUrl) {
        onUpdateNode(node.id, {
          status: 'unlinked',
          lastCheckedAt: new Date().toLocaleTimeString(),
          lastLatencyMs: undefined,
          lastHttpStatus: undefined,
        });
        setTestFeedback('No endpoint URL configured yet.');
        return;
      }

      const res = await fetch('/api/proxy/ping', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: targetUrl }),
      });
      const data = await res.json();
      const status: FlowNodeStatus = data.ok ? 'connected' : 'pending';
      onUpdateNode(node.id, {
        status,
        lastCheckedAt: new Date().toLocaleTimeString(),
        lastLatencyMs: data.latencyMs,
        lastHttpStatus: data.status,
      });
      setTestFeedback(
        data.ok
          ? `Connected (HTTP ${data.status} · ${data.latencyMs} ms)`
          : `Unreachable (${data.statusText || data.error || 'Error'})`
      );
    } catch (err) {
      onUpdateNode(node.id, {
        status: 'pending',
        lastCheckedAt: new Date().toLocaleTimeString(),
      });
      setTestFeedback(err instanceof Error ? err.message : 'Connection test failed');
    } finally {
      setTestingNodeIds((prev) => ({ ...prev, [node.id]: false }));
    }
  };

  const handleTestAll = async () => {
    for (const node of visibleNodes) {
      await testNodeConnection(node);
    }
  };

  const handleSaveInspector = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedNode) return;
    const trimmedUrl = draftUrl.trim();
    const nextStatus: FlowNodeStatus =
      selectedNode.endpointType === 'ai' && settings.aiEngine === 'gemini'
        ? 'connected'
        : trimmedUrl
          ? selectedNode.status === 'unlinked'
            ? 'pending'
            : selectedNode.status
          : 'unlinked';

    onUpdateNode(selectedNode.id, {
      url: trimmedUrl,
      notes: draftNotes.trim(),
      status: nextStatus,
    });
    onSyncUrlToSettings(selectedNode.endpointType, trimmedUrl);
    setTestFeedback('Saved URL & synced to workspace settings.');
  };

  return (
    <div className="flex-1 flex flex-col bg-[#090D14] overflow-hidden">
      {/* Canvas Toolbar */}
      <div className="h-9 px-3 border-b border-slate-800/80 bg-[#0D121D] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 text-xs text-slate-400">
          <span className="font-medium text-slate-200">System Flow (n8n Map)</span>
          <span aria-hidden="true">·</span>
          <span>Drag nodes to arrange · Click any node to edit URL & test connection</span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleTestAll}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-medium bg-blue-600 hover:bg-blue-500 text-white transition-colors whitespace-nowrap"
          >
            <Activity className="w-3 h-3" />
            <span>Test All Connections</span>
          </button>
          <button
            type="button"
            onClick={onResetLayout}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-medium text-slate-300 hover:text-white bg-slate-800/70 hover:bg-slate-800 border border-slate-700/70 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset Layout</span>
          </button>
        </div>
      </div>

      {/* Main Split: Dot-Grid Canvas + Optional Node Inspector */}
      <div className="flex-1 flex overflow-hidden relative">
        <div
          ref={canvasRef}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          onClick={() => setSelectedNodeId(null)}
          className="flex-1 n8n-dot-grid relative overflow-auto select-none"
        >
          <div className="min-w-[980px] min-h-[540px] relative w-full h-full">
            {/* SVG Cubic Bezier Wires */}
            <svg className="absolute inset-0 w-full h-full pointer-events-none">
              <defs>
                <marker
                  id="arrow-head"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569" />
                </marker>
                <marker
                  id="arrow-head-active"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#3B82F6" />
                </marker>
              </defs>

              {visibleEdges.map((edge) => {
                const src = visibleNodeMap.get(edge.from);
                const dst = visibleNodeMap.get(edge.to);
                if (!src || !dst) return null;

                const x1 = src.x + NODE_WIDTH;
                const y1 = src.y + NODE_HEIGHT / 2;
                const x2 = dst.x;
                const y2 = dst.y + NODE_HEIGHT / 2;
                const dx = Math.max(55, Math.abs(x2 - x1) * 0.45);
                const pathD = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
                const isConnectedEdge =
                  src.status === 'connected' || dst.status === 'connected';
                const midX = (x1 + x2) / 2;
                const midY = (y1 + y2) / 2 - 10;

                return (
                  <g key={edge.id}>
                    <path
                      d={pathD}
                      fill="none"
                      stroke={isConnectedEdge ? '#3B82F6' : '#334155'}
                      strokeWidth={isConnectedEdge ? 2 : 1.6}
                      strokeDasharray={isConnectedEdge ? undefined : '5 5'}
                      markerEnd={isConnectedEdge ? 'url(#arrow-head-active)' : 'url(#arrow-head)'}
                    />
                    <text
                      x={midX}
                      y={midY}
                      textAnchor="middle"
                      fill="#64748B"
                      fontSize="10.5"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {edge.label}
                    </text>
                  </g>
                );
              })}
            </svg>

            {/* Draggable Nodes */}
            {visibleNodes.map((node) => {
              const isSelected = node.id === selectedNodeId;
              const isTesting = Boolean(testingNodeIds[node.id]);
              const statusMeta = statusLabel(node.status);

              return (
                <div
                  key={node.id}
                  onPointerDown={(e) => handlePointerDown(node, e)}
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    left: node.x,
                    top: node.y,
                    width: NODE_WIDTH,
                    minHeight: NODE_HEIGHT,
                  }}
                  className={`absolute rounded-lg bg-[#111726] border transition-colors cursor-grab active:cursor-grabbing p-3 flex flex-col justify-between ${
                    isSelected
                      ? 'border-blue-500 ring-1 ring-blue-500/40'
                      : 'border-slate-800 hover:border-slate-700'
                  }`}
                >
                  {/* Input / Output Connector Anchors */}
                  <div className="w-2.5 h-2.5 rounded-full bg-slate-700 border border-slate-500 absolute -left-1.5 top-1/2 -translate-y-1/2" />
                  <div className="w-2.5 h-2.5 rounded-full bg-slate-700 border border-slate-500 absolute -right-1.5 top-1/2 -translate-y-1/2" />

                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-7 h-7 rounded-md bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0">
                        {getNodeIcon(node.endpointType)}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-100 truncate">
                          {node.label}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400 truncate">
                          {node.subtitle}
                        </div>
                      </div>
                    </div>
                    {isTesting && <Loader2 className="w-3.5 h-3.5 text-blue-400 animate-spin shrink-0" />}
                  </div>

                  {/* Owner-Only WIP Badge: strictly hidden from public visitors */}
                  {node.isWip && ownerMode && (
                    <div className="mt-2 text-[11px] font-medium text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded px-2 py-0.5 truncate">
                      In Progress · กำลังพัฒนาระบบ
                    </div>
                  )}

                  <div className="mt-2.5 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px]">
                    <span className={`font-medium ${statusMeta.colorClass}`}>
                      {statusMeta.text}
                    </span>
                    <span className="font-mono text-slate-500 tabular-nums">
                      {node.lastLatencyMs !== undefined ? `${node.lastLatencyMs}ms` : node.url ? 'URL set' : 'No URL'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Side Node Inspector */}
        {selectedNode && (
          <div className="w-80 bg-[#0E131F] border-l border-slate-800/90 flex flex-col shrink-0 overflow-y-auto">
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                {getNodeIcon(selectedNode.endpointType)}
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-100 truncate">
                    {selectedNode.label}
                  </div>
                  <div className="text-[11px] font-mono text-slate-400 truncate">
                    {selectedNode.subtitle}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedNodeId(null)}
                className="p-1 rounded text-slate-400 hover:text-slate-100 hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveInspector} className="p-4 space-y-4">
              {selectedNode.isWip && ownerMode && (
                <div className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-md px-3 py-2">
                  In Progress · กำลังพัฒนาระบบ
                </div>
              )}

              <div className="flex items-center justify-between text-xs border-b border-slate-800/80 pb-3">
                <span className="text-slate-400">Live Status</span>
                <span className={`font-semibold ${statusLabel(selectedNode.status).colorClass}`}>
                  {statusLabel(selectedNode.status).text}
                </span>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">Endpoint / Service URL</label>
                <input
                  type="text"
                  value={draftUrl}
                  onChange={(e) => setDraftUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 text-xs font-mono bg-[#0B0F17] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">Notes</label>
                <textarea
                  rows={3}
                  value={draftNotes}
                  onChange={(e) => setDraftNotes(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-[#0B0F17] border border-slate-800 rounded-md text-slate-200 focus:outline-none focus:border-blue-500 resize-none"
                />
              </div>

              {selectedNode.lastCheckedAt && (
                <div className="text-[11px] font-mono text-slate-400 space-y-0.5 tabular-nums">
                  <div>Last checked: {selectedNode.lastCheckedAt}</div>
                  {selectedNode.lastHttpStatus !== undefined && (
                    <div>
                      HTTP {selectedNode.lastHttpStatus} · {selectedNode.lastLatencyMs ?? 0} ms
                    </div>
                  )}
                </div>
              )}

              {testFeedback && (
                <div className="text-xs px-3 py-2 rounded-md bg-slate-900 border border-slate-800 text-slate-200">
                  {testFeedback}
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 transition-colors"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save URL</span>
                </button>
                <button
                  type="button"
                  disabled={Boolean(testingNodeIds[selectedNode.id])}
                  onClick={() => testNodeConnection(selectedNode, draftUrl)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white transition-colors disabled:opacity-50"
                >
                  {testingNodeIds[selectedNode.id] ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5" />
                  )}
                  <span>Test Connection</span>
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
