import React, { useRef, useState } from 'react';
import {
  ChevronDown,
  CreditCard,
  Download,
  FolderPlus,
  Lock,
  Rocket,
  Settings,
  ShieldCheck,
  Upload,
  Wallet,
} from 'lucide-react';
import { Project } from '../types';

interface TopBarProps {
  projects: Project[];
  activeProject: Project;
  ownerMode: boolean;
  pendingBillingCount: number;
  onSelectProject: (projectId: string) => void;
  onOpenNewProject: () => void;
  onUploadZip: (file: File) => void;
  onExportZip: () => void;
  onOpenDeploy: () => void;
  onOpenPlans: () => void;
  onOpenOwnerBilling: () => void;
  onOpenSettings: () => void;
  onToggleOwnerMode: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  projects,
  activeProject,
  ownerMode,
  pendingBillingCount,
  onSelectProject,
  onOpenNewProject,
  onUploadZip,
  onExportZip,
  onOpenDeploy,
  onOpenPlans,
  onOpenOwnerBilling,
  onOpenSettings,
  onToggleOwnerMode,
}) => {
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const zipInputRef = useRef<HTMLInputElement>(null);

  const handleZipChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadZip(file);
      e.target.value = '';
    }
  };

  return (
    <header className="h-13 bg-[#0E131F] border-b border-slate-800/90 px-4 flex items-center justify-between gap-4 shrink-0 select-none z-30">
      {/* Left Zone: Brand + Project Switcher */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-7 h-7 rounded-md bg-blue-600 flex items-center justify-center text-white font-bold text-xs tracking-tight">
            OC
          </div>
          <span className="text-sm font-semibold tracking-tight text-slate-100 whitespace-nowrap">
            OmniCode Studio
          </span>
        </div>

        <span className="text-slate-700 shrink-0" aria-hidden="true">
          /
        </span>

        {/* Project Switcher Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setSwitcherOpen((prev) => !prev)}
            className="flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-slate-900/90 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
          >
            <span className="max-w-[140px] truncate">{activeProject.name}</span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          </button>

          {switcherOpen && (
            <>
              <div
                className="fixed inset-0 z-30"
                onClick={() => setSwitcherOpen(false)}
              />
              <div className="absolute left-0 mt-1.5 w-64 rounded-lg bg-[#121826] border border-slate-800 shadow-xl py-1.5 z-40">
                <div className="px-3 py-1.5 text-[11px] font-medium text-slate-400 border-b border-slate-800/80">
                  Projects ({projects.length})
                </div>
                <div className="max-h-60 overflow-y-auto py-1">
                  {projects.map((proj) => {
                    const isActive = proj.id === activeProject.id;
                    return (
                      <button
                        key={proj.id}
                        type="button"
                        onClick={() => {
                          onSelectProject(proj.id);
                          setSwitcherOpen(false);
                        }}
                        className={`w-full text-left px-3 py-2 flex items-center justify-between gap-2 text-xs transition-colors ${
                          isActive
                            ? 'bg-blue-600/15 text-blue-300 font-medium'
                            : 'text-slate-300 hover:bg-slate-800/70'
                        }`}
                      >
                        <span className="truncate">{proj.name}</span>
                        <span className="text-[11px] text-slate-500 shrink-0">
                          {proj.template === 'gas'
                            ? 'Code.gs'
                            : proj.template === 'react-vite'
                              ? 'React'
                              : 'HTML'}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div className="border-t border-slate-800/80 pt-1 px-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSwitcherOpen(false);
                      onOpenNewProject();
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium text-blue-400 hover:bg-blue-500/10 transition-colors"
                  >
                    <FolderPlus className="w-3.5 h-3.5" />
                    <span>+ New Project</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenNewProject}
          className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800/80 transition-colors whitespace-nowrap shrink-0"
        >
          <FolderPlus className="w-3.5 h-3.5 text-slate-400" />
          <span>New Project</span>
        </button>
      </div>

      {/* Right Zone: Workspace Actions */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        <input
          ref={zipInputRef}
          type="file"
          accept=".zip,application/zip"
          onChange={handleZipChange}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => zipInputRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800/80 border border-transparent hover:border-slate-700/80 transition-colors whitespace-nowrap shrink-0"
        >
          <Upload className="w-3.5 h-3.5 text-slate-400" />
          <span>Upload .ZIP</span>
        </button>

        <button
          type="button"
          onClick={onExportZip}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800/80 border border-transparent hover:border-slate-700/80 transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5 text-slate-400" />
          <span>Export .ZIP</span>
        </button>

        <div className="h-4 w-px bg-slate-800 mx-1 shrink-0" />

        <button
          type="button"
          onClick={onOpenPlans}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800/80 transition-colors whitespace-nowrap shrink-0"
        >
          <CreditCard className="w-3.5 h-3.5 text-slate-400" />
          <span>Plans</span>
        </button>

        <button
          type="button"
          onClick={onOpenOwnerBilling}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800/80 transition-colors whitespace-nowrap shrink-0"
        >
          <Wallet className="w-3.5 h-3.5 text-slate-400" />
          <span>Owner Billing</span>
          {pendingBillingCount > 0 && (
            <span className="text-[11px] font-mono tabular-nums text-amber-400">
              ({pendingBillingCount})
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800/80 transition-colors whitespace-nowrap shrink-0"
        >
          <Settings className="w-3.5 h-3.5 text-slate-400" />
          <span>Settings</span>
        </button>

        <button
          type="button"
          onClick={onToggleOwnerMode}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
            ownerMode
              ? 'bg-amber-500/15 border-amber-500/40 text-amber-300 hover:bg-amber-500/20'
              : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white hover:bg-slate-800'
          }`}
          title={ownerMode ? 'Owner Mode Active (Click to Lock)' : 'Unlock Owner Mode with PIN'}
        >
          {ownerMode ? (
            <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
          ) : (
            <Lock className="w-3.5 h-3.5 text-slate-400" />
          )}
          <span>Owner Mode</span>
        </button>

        <button
          type="button"
          onClick={onOpenDeploy}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white transition-colors whitespace-nowrap shrink-0 ml-1"
        >
          <Rocket className="w-3.5 h-3.5" />
          <span>Auto-Deploy</span>
        </button>
      </div>
    </header>
  );
};
