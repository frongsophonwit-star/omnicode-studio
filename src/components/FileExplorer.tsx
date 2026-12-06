import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  FileCode2,
  FileImage,
  FileJson,
  FilePlus2,
  FileText,
  FolderOpen,
  Pencil,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ProjectFile } from '../types';
import { getMimeType, isBinaryFilePath } from '../utils/zipUtils';

interface FileExplorerProps {
  files: ProjectFile[];
  activeFile: string | null;
  onSelectFile: (path: string) => void;
  onCreateFile: (path: string, initialContent?: string, isBinary?: boolean, mimeType?: string) => void;
  onRenameFile: (oldPath: string, newPath: string) => void;
  onDeleteFile: (path: string) => void;
}

function getFileIcon(file: ProjectFile) {
  if (file.isBinary) {
    return <FileImage className="w-3.5 h-3.5 text-emerald-400 shrink-0" />;
  }
  const ext = file.path.split('.').pop()?.toLowerCase() || '';
  if (ext === 'json') return <FileJson className="w-3.5 h-3.5 text-amber-400 shrink-0" />;
  if (['html', 'htm', 'tsx', 'ts', 'jsx', 'js', 'gs', 'css', 'py', 'sql', 'svg'].includes(ext)) {
    return <FileCode2 className="w-3.5 h-3.5 text-blue-400 shrink-0" />;
  }
  return <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />;
}

export const FileExplorer: React.FC<FileExplorerProps> = ({
  files,
  activeFile,
  onSelectFile,
  onCreateFile,
  onRenameFile,
  onDeleteFile,
}) => {
  const [search, setSearch] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [newPath, setNewPath] = useState('');
  const [renamingPath, setRenamingPath] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const singleFileInputRef = useRef<HTMLInputElement>(null);

  const filteredFiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q ? files.filter((f) => f.path.toLowerCase().includes(q)) : files;
    return [...list].sort((a, b) => a.path.localeCompare(b.path));
  }, [files, search]);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newPath.trim().replace(/^\/+/, '');
    if (!clean) return;
    if (files.some((f) => f.path === clean)) {
      onSelectFile(clean);
      setIsCreating(false);
      setNewPath('');
      return;
    }
    onCreateFile(clean, '');
    setIsCreating(false);
    setNewPath('');
  };

  const startRename = (path: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setRenamingPath(path);
    setRenameValue(path);
  };

  const commitRename = () => {
    if (!renamingPath) return;
    const clean = renameValue.trim().replace(/^\/+/, '');
    if (clean && clean !== renamingPath && !files.some((f) => f.path === clean)) {
      onRenameFile(renamingPath, clean);
    }
    setRenamingPath(null);
    setRenameValue('');
  };

  const handleUploadSingleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isBinary = isBinaryFilePath(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (isBinary) {
        const result = String(reader.result || '');
        const base64 = result.includes(',') ? result.split(',')[1] : result;
        onCreateFile(`assets/${file.name}`, base64, true, file.type || getMimeType(file.name));
      } else {
        onCreateFile(file.name, String(reader.result || ''), false);
      }
    };
    if (isBinary) {
      reader.readAsDataURL(file);
    } else {
      reader.readAsText(file);
    }
    e.target.value = '';
  };

  return (
    <aside className="w-60 xl:w-64 bg-[#0D121D] border-r border-slate-800/90 flex flex-col shrink-0 select-none">
      {/* Header */}
      <div className="h-10 px-3 border-b border-slate-800/80 flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
          <FolderOpen className="w-3.5 h-3.5 text-slate-400" />
          <span>Files</span>
          <span className="text-[11px] font-normal text-slate-500 tabular-nums">
            {files.length}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <input
            ref={singleFileInputRef}
            type="file"
            onChange={handleUploadSingleFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => singleFileInputRef.current?.click()}
            title="Import File or Image Asset"
            className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition-colors"
          >
            <Upload className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setIsCreating(true);
              setNewPath('');
            }}
            title="New File (any extension)"
            className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition-colors"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="p-2 border-b border-slate-800/60">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search files..."
            className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-slate-900/90 border border-slate-800 rounded-md text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-blue-500/70"
          />
        </div>
      </div>

      {/* Inline New File Creator */}
      {isCreating && (
        <form onSubmit={handleCreateSubmit} className="p-2 border-b border-slate-800 bg-slate-900/60 space-y-1.5">
          <input
            type="text"
            autoFocus
            value={newPath}
            onChange={(e) => setNewPath(e.target.value)}
            placeholder="e.g. src/utils.ts or Code.gs"
            className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#0B0F17] border border-blue-500/60 rounded text-slate-100 placeholder:text-slate-500 focus:outline-none"
          />
          <div className="flex items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setIsCreating(false)}
              className="px-2 py-1 text-[11px] text-slate-400 hover:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-2.5 py-1 text-[11px] font-medium bg-blue-600 hover:bg-blue-500 text-white rounded"
            >
              Create
            </button>
          </div>
        </form>
      )}

      {/* File List */}
      <div className="flex-1 overflow-y-auto py-1.5">
        {filteredFiles.length === 0 ? (
          <div className="px-3 py-6 text-center text-xs text-slate-500">
            No matching files
          </div>
        ) : (
          filteredFiles.map((file) => {
            const isActive = file.path === activeFile;
            const isRenaming = renamingPath === file.path;

            if (isRenaming) {
              return (
                <div key={file.path} className="px-2 py-1 flex items-center gap-1">
                  <input
                    type="text"
                    autoFocus
                    value={renameValue}
                    onChange={(e) => setRenameValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitRename();
                      if (e.key === 'Escape') setRenamingPath(null);
                    }}
                    className="flex-1 min-w-0 px-2 py-1 text-xs font-mono bg-slate-950 border border-blue-500/70 rounded text-slate-100 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={commitRename}
                    className="p-1 text-emerald-400 hover:bg-slate-800 rounded"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setRenamingPath(null)}
                    className="p-1 text-slate-400 hover:bg-slate-800 rounded"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            }

            return (
              <div
                key={file.path}
                onClick={() => onSelectFile(file.path)}
                className={`group px-3 py-1.5 flex items-center justify-between gap-2 cursor-pointer text-xs transition-colors ${
                  isActive
                    ? 'bg-blue-600/15 text-blue-200 font-medium'
                    : 'text-slate-300 hover:bg-slate-800/50 hover:text-slate-100'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {getFileIcon(file)}
                  <span className="truncate font-mono text-[12px]">{file.path}</span>
                </div>
                <div className="flex items-center gap-0.5 shrink-0">
                  {file.isBinary && (
                    <span className="text-[10px] font-mono text-slate-500 mr-1">BIN</span>
                  )}
                  <button
                    type="button"
                    onClick={(e) => startRename(file.path, e)}
                    title="Rename file"
                    className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-slate-700/70 text-slate-400 hover:text-slate-100 transition-opacity"
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteFile(file.path);
                    }}
                    title="Delete file"
                    className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-red-500/20 text-slate-400 hover:text-red-400 transition-opacity"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Footer helper */}
      <div className="px-3 py-2 border-t border-slate-800/80 text-[11px] text-slate-500 flex items-center justify-between">
        <span>All file types</span>
        <span>Binary safe</span>
      </div>
    </aside>
  );
};
