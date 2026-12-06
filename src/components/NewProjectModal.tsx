import React, { useState } from 'react';
import { Code2, FileSpreadsheet, Layers, X } from 'lucide-react';
import { ProjectTemplate } from '../types';

interface NewProjectModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (name: string, template: ProjectTemplate, description: string) => void;
}

const TEMPLATES: Array<{
  id: ProjectTemplate;
  title: string;
  subtitle: string;
  filesSummary: string;
  icon: React.ReactNode;
}> = [
  {
    id: 'html-tailwind',
    title: 'HTML + Tailwind CSS',
    subtitle: 'Static web app ready for instant Cloudflare Pages deploy',
    filesSummary: 'index.html · styles.css · app.js · services.json · logo.svg',
    icon: <Code2 className="w-5 h-5 text-blue-400" />,
  },
  {
    id: 'react-vite',
    title: 'React + Vite',
    subtitle: 'Interactive TypeScript dashboard with live JSX sandbox preview',
    filesSummary: 'index.html · src/App.tsx · src/styles.css · package.json',
    icon: <Layers className="w-5 h-5 text-emerald-400" />,
  },
  {
    id: 'gas',
    title: 'Google Apps Script (Code.gs)',
    subtitle: 'Google Sheets API backend + HTML Web App + SQL reference',
    filesSummary: 'Code.gs · WebApp.html · appsscript.json · schema.sql',
    icon: <FileSpreadsheet className="w-5 h-5 text-amber-400" />,
  },
];

export const NewProjectModal: React.FC<NewProjectModalProps> = ({ open, onClose, onCreate }) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [template, setTemplate] = useState<ProjectTemplate>('html-tailwind');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onCreate(trimmed, template, description.trim() || `${template} workspace`);
    setName('');
    setDescription('');
    setTemplate('html-tailwind');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg rounded-xl bg-[#111726] border border-slate-800 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">New Project</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Choose a template to scaffold your workspace files
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-100 hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">Project Name</label>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. booking-portal or line-order-bot"
              className="w-full px-3 py-2 text-sm bg-[#0B0F17] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">Description (Optional)</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="คำอธิบายสั้นๆ ของโปรเจกต์ (ภาษาไทยหรือ English)"
              className="w-full px-3 py-2 text-sm bg-[#0B0F17] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-300">Starter Template</label>
            <div className="space-y-2">
              {TEMPLATES.map((tpl) => {
                const selected = tpl.id === template;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setTemplate(tpl.id)}
                    className={`w-full text-left p-3 rounded-lg border transition-colors flex items-start gap-3 ${
                      selected
                        ? 'bg-blue-600/10 border-blue-500/60'
                        : 'bg-[#0B0F17] border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="mt-0.5 shrink-0">{tpl.icon}</div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-100">{tpl.title}</div>
                      <div className="text-xs text-slate-400 mt-0.5">{tpl.subtitle}</div>
                      <div className="text-[11px] font-mono text-slate-500 mt-1">
                        {tpl.filesSummary}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white"
            >
              Create Project
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
