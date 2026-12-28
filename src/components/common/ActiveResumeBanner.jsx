import React from 'react';
import { Link } from 'react-router-dom';
import { FileText, Upload, FolderOpen, AlertCircle, Sparkles } from 'lucide-react';
import { useApp } from '../../context/AppContext';

/**
 * Shared banner displayed across AI feature pages to show which resume from
 * the user's Central Resume Library is currently being used (with optional
 * inline switching to another saved resume), or a clear prompt to upload one.
 */
export default function ActiveResumeBanner({
  selectedResumeId = '',
  onChangeResumeId = null,
  allowSwitch = true,
  featureLabel = 'this feature',
  compact = false,
}) {
  const { libraryResumes, activeLibraryResume, libraryLoading } = useApp();

  if (libraryLoading && libraryResumes.length === 0) {
    return (
      <div className="rounded-2xl border border-brand-border bg-white px-4 py-3 text-xs text-brand-muted flex items-center gap-2">
        <div className="w-3.5 h-3.5 rounded-full border-2 border-brand-soft border-t-brand-primary animate-spin" />
        Loading your active resume...
      </div>
    );
  }

  const effectiveResume =
    (selectedResumeId
      ? libraryResumes.find((r) => String(r.id) === String(selectedResumeId))
      : null) ||
    activeLibraryResume ||
    null;

  if (!effectiveResume) {
    return (
      <div className="rounded-2xl border border-dashed border-brand-primary/50 bg-brand-light/50 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-white border border-brand-soft flex items-center justify-center shrink-0 text-brand-primary">
            <AlertCircle className="w-4 h-4" />
          </div>
          <div>
            <div className="text-sm font-bold text-brand-plum">No Active Resume Selected</div>
            <p className="text-xs text-brand-muted mt-0.5 leading-relaxed">
              Upload your CV once in your{' '}
              <span className="font-semibold text-brand-deep">Resume Library</span> so {featureLabel} can
              automatically use your real experience without re-uploading.
            </p>
          </div>
        </div>
        <Link
          to="/resume-library"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-[11px] bg-brand-primary hover:bg-brand-deep text-white text-xs font-semibold shrink-0 transition-colors shadow-sm"
        >
          <Upload className="w-3.5 h-3.5" />
          Go to Resume Library
        </Link>
      </div>
    );
  }

  const isUsingActive = !selectedResumeId || String(effectiveResume.id) === String(activeLibraryResume?.id);

  return (
    <div
      className={`rounded-2xl border border-brand-border bg-white shadow-soft flex flex-col md:flex-row md:items-center justify-between gap-3 ${
        compact ? 'px-4 py-2.5' : 'px-5 py-3.5'
      }`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-9 h-9 rounded-xl bg-brand-light text-brand-deep flex items-center justify-center shrink-0">
          <FileText className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] font-bold uppercase tracking-wider text-brand-primary inline-flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              {isUsingActive ? 'Active Resume Context' : 'Selected Resume'}
            </span>
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-brand-light text-brand-deep">
              v{effectiveResume.version || 1}
            </span>
            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-brand-blush text-brand-muted uppercase">
              {effectiveResume.sourceType === 'upload'
                ? effectiveResume.fileType || 'FILE'
                : 'BUILDER'}
            </span>
          </div>
          <div className="text-sm font-bold text-brand-plum truncate mt-0.5">
            {effectiveResume.title}
            {effectiveResume.originalFilename &&
              effectiveResume.originalFilename !== effectiveResume.title && (
                <span className="text-xs font-normal text-brand-muted ml-2">
                  ({effectiveResume.originalFilename})
                </span>
              )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0 flex-wrap">
        {allowSwitch && onChangeResumeId && libraryResumes.length > 1 && (
          <select
            aria-label="Switch resume for this request"
            value={selectedResumeId || ''}
            onChange={(e) => onChangeResumeId(e.target.value)}
            className="text-xs bg-brand-blush/80 border border-brand-border rounded-[10px] px-2.5 py-1.5 text-brand-plum font-medium focus:outline-none focus:ring-2 focus:ring-brand-soft"
          >
            <option value="">
              Use Active ({activeLibraryResume?.title} · v{activeLibraryResume?.version || 1})
            </option>
            {libraryResumes
              .filter((r) => String(r.id) !== String(activeLibraryResume?.id))
              .map((r) => (
                <option key={r.id} value={String(r.id)}>
                  {r.title} · v{r.version || 1}
                </option>
              ))}
          </select>
        )}
        <Link
          to="/resume-library"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] border border-brand-border bg-white hover:bg-brand-light/70 text-xs font-semibold text-brand-deep transition-colors"
        >
          <FolderOpen className="w-3.5 h-3.5" />
          Manage Library
        </Link>
      </div>
    </div>
  );
}
