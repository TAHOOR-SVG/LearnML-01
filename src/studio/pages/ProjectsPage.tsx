import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Copy,
  Download,
  FolderOpen,
  HardDrive,
  Pencil,
  Play,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { usePageTitle } from '../../hooks/usePageTitle';
import {
  ConfirmationDialog,
  EmptyState,
  ExperimentPanel,
  PageHeader,
  PrimaryButton,
  PrimaryLinkButton,
  ResultPanel,
  SecondaryButton,
  StatusBadge,
  ToastBanner,
} from '../../components/ui/DesignSystem';
import { useStudio } from '../hooks/StudioContext';
import {
  getStorageOverview,
  serializeProjectForExport,
  validateAndImportProjectJson,
} from '../storage/projectStorage';
import { triggerDownloadText } from '../parsers/datasetParser';
import type { StudioProject } from '../types/studio';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const ProjectsPage: React.FC = () => {
  usePageTitle(
    'Saved Projects — ML Studio',
    'Manage your browser-local ML Studio projects, rename, duplicate, export/import project JSON, and inspect IndexedDB storage.',
  );
  const navigate = useNavigate();
  const {
    projects,
    activeProject,
    selectProject,
    duplicateProjectById,
    deleteProjectById,
    renameProjectById,
    importProjectObject,
  } = useStudio();

  const [storage, setStorage] = useState<{
    projectCount: number;
    estimatedBytesUsed: number;
    quotaBytes: number | null;
  } | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<StudioProject | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  useEffect(() => {
    void getStorageOverview().then(setStorage);
  }, [projects]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3200);
  };

  const handleOpen = async (id: string) => {
    await selectProject(id);
    navigate('/studio/workspace');
  };

  const handleExport = (proj: StudioProject) => {
    const json = serializeProjectForExport(proj);
    const slug = proj.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    triggerDownloadText(`${slug || 'learnml-project'}.json`, json, 'application/json');
    showToast(`Exported "${proj.name}" as JSON.`);
  };

  const handleImportFile = async (file: File) => {
    setImportError(null);
    try {
      const text = await file.text();
      const proj = validateAndImportProjectJson(text);
      await importProjectObject(proj);
      showToast(`Imported project "${proj.name}".`);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Failed to import project JSON.');
    }
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="flex items-center gap-2 text-xs font-semibold text-[#52615D]">
        <Link to="/studio" className="inline-flex items-center gap-1 hover:text-[#086B57]">
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          ML Studio
        </Link>
        <span>/</span>
        <span className="text-[#14213D]">Projects</span>
      </div>

      <PageHeader
        kicker="INDEXEDDB LOCAL STORAGE"
        titleBefore="Saved"
        titleAccent="projects."
        subtitle="Manage, duplicate, back up, or delete your browser-local ML Studio workspaces. Nothing leaves your device."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-2 rounded-[12px] border border-[#DCE4DF] bg-white hover:border-[#086B57] px-3.5 py-2 text-xs font-bold text-[#14213D] cursor-pointer min-h-[40px]">
              <Upload className="w-3.5 h-3.5 text-[#086B57]" aria-hidden="true" />
              <span>Import JSON</span>
              <input
                type="file"
                accept=".json,application/json"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleImportFile(f);
                  e.target.value = '';
                }}
              />
            </label>
            <PrimaryLinkButton to="/studio/datasets" size="sm">
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>New Project</span>
            </PrimaryLinkButton>
          </div>
        }
      />

      <ToastBanner message={toast} />

      {importError ? (
        <div
          role="alert"
          className="rounded-[12px] border border-[#EABBC9] bg-[#FCEBF2]/60 px-4 py-3 text-xs font-semibold text-[#9F1239]"
        >
          {importError}
        </div>
      ) : null}

      {/* Storage Overview */}
      {storage ? (
        <ResultPanel tone="white" className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[10px] bg-[#E8F6F0] border border-[#BCD2C7] flex items-center justify-center shrink-0">
              <HardDrive className="w-5 h-5 text-[#086B57]" aria-hidden="true" />
            </div>
            <div>
              <p className="text-[11px] font-mono uppercase text-[#52615D]">Saved Workspaces</p>
              <p className="text-lg font-extrabold text-[#14213D] tabular-nums">{storage.projectCount}</p>
            </div>
          </div>
          <div>
            <p className="text-[11px] font-mono uppercase text-[#52615D]">Estimated Local Usage</p>
            <p className="text-lg font-extrabold text-[#14213D] tabular-nums">
              {formatBytes(storage.estimatedBytesUsed)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-mono uppercase text-[#52615D]">Browser Storage Quota</p>
            <p className="text-sm font-bold text-[#334155] tabular-nums">
              {storage.quotaBytes ? formatBytes(storage.quotaBytes) : 'Browser managed'}
            </p>
          </div>
        </ResultPanel>
      ) : null}

      {projects.length === 0 ? (
        <EmptyState
          illustration={
            <div className="w-12 h-12 rounded-[14px] bg-[#E8F6F0] border border-[#BCD2C7] flex items-center justify-center">
              <FolderOpen className="w-6 h-6 text-[#086B57]" aria-hidden="true" />
            </div>
          }
          title="No saved projects yet"
          description="Create a project from one of the 10 sample datasets or upload your own CSV/XLSX/JSON file inside ML Studio."
          action={<PrimaryLinkButton to="/studio/datasets">Start First Project</PrimaryLinkButton>}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {projects.map((proj) => {
            const isActive = activeProject?.id === proj.id;
            const isRenaming = renamingId === proj.id;
            return (
              <ExperimentPanel
                key={proj.id}
                className={`flex flex-col justify-between gap-4 ${
                  isActive ? 'border-[#086B57] ring-1 ring-[#086B57]/15' : ''
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <StatusBadge tone={isActive ? 'success' : 'neutral'}>
                      {isActive ? 'ACTIVE' : proj.trainingConfig.problemType.toUpperCase()}
                    </StatusBadge>
                    <span className="text-[11px] font-mono text-[#52615D]">
                      Stage: {proj.currentStage.toUpperCase()}
                    </span>
                  </div>

                  {isRenaming ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void renameProjectById(proj.id, renameDraft);
                        setRenamingId(null);
                        showToast('Project renamed.');
                      }}
                      className="flex items-center gap-2"
                    >
                      <input
                        autoFocus
                        type="text"
                        value={renameDraft}
                        onChange={(e) => setRenameDraft(e.target.value)}
                        className="flex-1 rounded-[10px] border border-[#086B57] bg-white px-3 py-1.5 text-sm font-bold text-[#14213D]"
                      />
                      <PrimaryButton size="sm" type="submit">
                        Save
                      </PrimaryButton>
                      <SecondaryButton size="sm" type="button" onClick={() => setRenamingId(null)}>
                        Cancel
                      </SecondaryButton>
                    </form>
                  ) : (
                    <h2 className="text-lg font-extrabold text-[#14213D] truncate">{proj.name}</h2>
                  )}

                  <div className="text-xs text-[#52615D] space-y-0.5 font-mono">
                    <p>Dataset: {proj.datasetMeta.name}</p>
                    <p>
                      Model: {proj.activeModel ? proj.activeModel.algorithmLabel : 'Not trained yet'} ·{' '}
                      {proj.experimentRuns.length} run(s)
                    </p>
                    <p>Updated: {new Date(proj.updatedAt).toLocaleString()}</p>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#DCE4DF] flex flex-wrap items-center gap-2">
                  <PrimaryButton size="sm" onClick={() => void handleOpen(proj.id)}>
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Resume</span>
                  </PrimaryButton>
                  <SecondaryButton
                    size="sm"
                    onClick={() => {
                      setRenamingId(proj.id);
                      setRenameDraft(proj.name);
                    }}
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Rename</span>
                  </SecondaryButton>
                  <SecondaryButton
                    size="sm"
                    onClick={() => {
                      void duplicateProjectById(proj.id).then((c) => {
                        if (c) showToast(`Duplicated as "${c.name}".`);
                      });
                    }}
                  >
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Duplicate</span>
                  </SecondaryButton>
                  <SecondaryButton size="sm" onClick={() => handleExport(proj)}>
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>JSON</span>
                  </SecondaryButton>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(proj)}
                    aria-label={`Delete ${proj.name}`}
                    className="inline-flex items-center justify-center px-2.5 py-2 rounded-[10px] border border-[#EABBC9] bg-white hover:bg-[#FCEBF2] text-[#9F1239] text-xs font-semibold min-h-[38px] cursor-pointer ml-auto"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </ExperimentPanel>
            );
          })}
        </div>
      )}

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        title="Delete Studio Project?"
        message={`This permanently removes "${deleteTarget?.name ?? ''}" and any locally saved rows from this browser's IndexedDB storage.`}
        confirmLabel="Delete Project"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          const name = deleteTarget.name;
          void deleteProjectById(deleteTarget.id).then(() => {
            setDeleteTarget(null);
            showToast(`Deleted "${name}".`);
          });
        }}
      />
    </div>
  );
};
