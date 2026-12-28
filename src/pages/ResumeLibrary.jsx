import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Upload,
  FileText,
  CheckCircle2,
  Eye,
  Pencil,
  Trash2,
  GitBranchPlus,
  AlertCircle,
  ScanSearch,
  Target,
  Sparkles,
  FilePlus2,
  Calendar,
  HardDrive,
  BookOpen,
} from 'lucide-react';
import PageHeader from '../components/common/PageHeader';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import Badge from '../components/common/Badge';
import Modal from '../components/common/Modal';
import EmptyState from '../components/common/EmptyState';
import { useApp } from '../context/AppContext';
import { backendApi } from '../services/apiService';

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXT = ['.pdf', '.docx'];

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  const normalized = String(dateStr).includes('T') ? dateStr : String(dateStr).replace(' ', 'T') + 'Z';
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

function validateResumeFile(file) {
  if (!file) return 'Please choose a file to upload.';
  const lower = file.name.toLowerCase();
  const hasAllowedExt = ALLOWED_EXT.some((ext) => lower.endsWith(ext));
  if (!hasAllowedExt) {
    return 'Unsupported file type. Only PDF (.pdf) and Word (.docx) resumes are supported.';
  }
  if (file.size === 0) return 'The selected file is empty.';
  if (file.size > MAX_BYTES) {
    return 'File is too large. Maximum allowed resume size is 5 MB.';
  }
  return '';
}

export default function ResumeLibrary() {
  const {
    libraryResumes,
    activeLibraryResume,
    libraryLoading,
    refreshResumeLibrary,
    activateLibraryResume,
    addToast,
  } = useApp();

  const fileInputRef = useRef(null);
  const versionFileInputRef = useRef(null);

  // Main Upload state
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadTitle, setUploadTitle] = useState('');
  const [setActiveOnUpload, setSetActiveOnUpload] = useState(true);
  const [uploadError, setUploadError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  // Action modals
  const [previewItem, setPreviewItem] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');

  const [renameTarget, setRenameTarget] = useState(null);
  const [renameValue, setRenameValue] = useState('');
  const [renaming, setRenaming] = useState(false);

  const [versionTarget, setVersionTarget] = useState(null);
  const [versionFile, setVersionFile] = useState(null);
  const [versionTitle, setVersionTitle] = useState('');
  const [versionSetActive, setVersionSetActive] = useState(true);
  const [versionError, setVersionError] = useState('');
  const [versionUploading, setVersionUploading] = useState(false);
  const [versionProgress, setVersionProgress] = useState(0);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [activatingId, setActivatingId] = useState(null);

  useEffect(() => {
    refreshResumeLibrary();
  }, [refreshResumeLibrary]);

  const handleFileChosen = (file) => {
    setUploadError('');
    const err = validateResumeFile(file);
    if (err) {
      setSelectedFile(null);
      setUploadError(err);
      return;
    }
    setSelectedFile(file);
    if (!uploadTitle) {
      const cleaned = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
      setUploadTitle(cleaned);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) handleFileChosen(file);
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    const err = validateResumeFile(selectedFile);
    if (err) {
      setUploadError(err);
      return;
    }
    setUploading(true);
    setUploadError('');
    setUploadProgress(0);
    try {
      const res = await backendApi.uploadToLibrary(
        selectedFile,
        { title: uploadTitle.trim(), setActive: setActiveOnUpload },
        (pct) => setUploadProgress(pct)
      );
      await refreshResumeLibrary();
      setSelectedFile(null);
      setUploadTitle('');
      setUploadProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = '';
      addToast(
        res?.resume?.isActive
          ? `"${res.resume.title}" uploaded and set as your Active Resume.`
          : `"${res?.resume?.title || 'Resume'}" saved to your library.`,
        'success'
      );
    } catch (uploadErr) {
      setUploadError(uploadErr.message || 'Could not upload resume. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const handleActivate = async (item) => {
    setActivatingId(item.id);
    try {
      await activateLibraryResume(item.id);
      addToast(`"${item.title}" (v${item.version || 1}) is now your Active Resume.`, 'success');
    } catch (err) {
      addToast(err.message || 'Failed to update Active Resume.', 'error');
    } finally {
      setActivatingId(null);
    }
  };

  const openPreview = async (item) => {
    setPreviewItem({ ...item, previewText: '' });
    setPreviewError('');
    setPreviewLoading(true);
    try {
      const res = await backendApi.previewLibraryResume(item.id);
      setPreviewItem(res.resume);
    } catch (err) {
      setPreviewError(err.message || 'Could not load resume preview.');
    } finally {
      setPreviewLoading(false);
    }
  };

  const openRename = (item) => {
    setRenameTarget(item);
    setRenameValue(item.title || '');
  };

  const handleRenameSubmit = async (e) => {
    e.preventDefault();
    if (!renameTarget) return;
    const trimmed = renameValue.trim();
    if (!trimmed) {
      addToast('Resume title cannot be empty.', 'error');
      return;
    }
    setRenaming(true);
    try {
      await backendApi.renameLibraryResume(renameTarget.id, trimmed);
      await refreshResumeLibrary();
      setRenameTarget(null);
      addToast('Resume renamed successfully.', 'success');
    } catch (err) {
      addToast(err.message || 'Failed to rename resume.', 'error');
    } finally {
      setRenaming(false);
    }
  };

  const openVersionModal = (item) => {
    setVersionTarget(item);
    setVersionFile(null);
    setVersionTitle(item.title || '');
    setVersionSetActive(true);
    setVersionError('');
    setVersionProgress(0);
  };

  const handleVersionSubmit = async (e) => {
    e.preventDefault();
    if (!versionTarget) return;
    const err = validateResumeFile(versionFile);
    if (err) {
      setVersionError(err);
      return;
    }
    setVersionUploading(true);
    setVersionError('');
    setVersionProgress(0);
    try {
      const res = await backendApi.uploadNewResumeVersion(
        versionTarget.id,
        versionFile,
        { title: versionTitle.trim(), setActive: versionSetActive },
        (pct) => setVersionProgress(pct)
      );
      await refreshResumeLibrary();
      setVersionTarget(null);
      setVersionFile(null);
      if (versionFileInputRef.current) versionFileInputRef.current.value = '';
      addToast(
        `Saved v${res?.resume?.version || 2} of "${res?.resume?.title || versionTarget.title}". Previous versions remain preserved.`,
        'success'
      );
    } catch (vErr) {
      setVersionError(vErr.message || 'Failed to upload new version.');
    } finally {
      setVersionUploading(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await backendApi.deleteLibraryResume(deleteTarget.id);
      await refreshResumeLibrary();
      addToast(`Deleted "${deleteTarget.title}". Historical reports remain preserved.`, 'info');
      setDeleteTarget(null);
    } catch (err) {
      addToast(err.message || 'Failed to delete resume.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const uploadedCount = libraryResumes.filter((r) => r.sourceType === 'upload').length;

  return (
    <div className="space-y-6">
      <PageHeader
        label="CENTRAL RESUME CONTEXT"
        title="Resume Library"
        description="Upload your CV once and keep it securely stored in your private account. Your Active Resume powers Resume Analyzer, Job Matcher, Career Gap Analysis, Career Roadmap, Mock Interview, Portfolio Builder, and Company Research automatically."
        actions={
          <>
            <Link to="/resume-creator">
              <Button variant="outline" size="sm">
                <FilePlus2 className="w-4 h-4" />
                Build in Creator
              </Button>
            </Link>
            {activeLibraryResume && (
              <Link to="/resume-analyzer">
                <Button size="sm">
                  <ScanSearch className="w-4 h-4" />
                  Analyze Active CV
                </Button>
              </Link>
            )}
          </>
        }
      />

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card padding="p-4" className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-brand-light text-brand-primary flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-brand-muted">
              Saved Resumes
            </div>
            <div className="text-xl font-extrabold text-brand-plum">{libraryResumes.length}</div>
          </div>
        </Card>

        <Card padding="p-4" highlighted className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-white text-brand-deep flex items-center justify-center shrink-0 shadow-sm">
            <Sparkles className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-brand-deep/80">
              Active Resume
            </div>
            <div className="text-sm font-extrabold text-brand-plum truncate">
              {activeLibraryResume
                ? `${activeLibraryResume.title} (v${activeLibraryResume.version || 1})`
                : 'None selected yet'}
            </div>
          </div>
        </Card>

        <Card padding="p-4" className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-brand-success flex items-center justify-center shrink-0">
            <HardDrive className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-brand-muted">
              Uploaded Files
            </div>
            <div className="text-xl font-extrabold text-brand-plum">{uploadedCount}</div>
          </div>
        </Card>
      </div>

      {/* Upload Dropzone Card */}
      <Card>
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-bold text-brand-plum">Upload a Resume</h2>
            <p className="text-xs text-brand-muted mt-0.5">
              Supported formats: PDF or DOCX (max 5 MB). Stored privately per user — never exposed publicly.
            </p>
          </div>
        </div>

        <form onSubmit={handleUploadSubmit} className="space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`cursor-pointer rounded-2xl border-2 border-dashed p-6 sm:p-8 text-center transition-all ${
              dragActive
                ? 'border-brand-primary bg-brand-light/70'
                : 'border-brand-soft bg-brand-blush/50 hover:bg-brand-light/40 hover:border-brand-primary/70'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              className="hidden"
              onChange={(e) => handleFileChosen(e.target.files?.[0])}
            />
            <div className="w-12 h-12 rounded-2xl bg-white border border-brand-border text-brand-primary flex items-center justify-center mx-auto mb-3 shadow-sm">
              <Upload className="w-5 h-5" />
            </div>
            {selectedFile ? (
              <div>
                <p className="text-sm font-bold text-brand-plum">{selectedFile.name}</p>
                <p className="text-xs text-brand-muted mt-1">
                  {formatBytes(selectedFile.size)} · Click to replace file
                </p>
              </div>
            ) : (
              <div>
                <p className="text-sm font-semibold text-brand-plum">
                  Drag &amp; drop your resume here, or{' '}
                  <span className="text-brand-primary underline">browse files</span>
                </p>
                <p className="text-xs text-brand-muted mt-1">PDF or DOCX up to 5 MB</p>
              </div>
            )}
          </div>

          {uploadError && (
            <div className="flex items-start gap-2 text-xs text-brand-error bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{uploadError}</span>
            </div>
          )}

          {selectedFile && (
            <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-3 items-end pt-1">
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-brand-plum mb-1">
                    Display Name (optional)
                  </label>
                  <input
                    type="text"
                    value={uploadTitle}
                    onChange={(e) => setUploadTitle(e.target.value)}
                    placeholder="e.g., Backend Developer CV 2026"
                    maxLength={140}
                    className="w-full px-3.5 py-2 rounded-[11px] border border-brand-border bg-white text-sm text-brand-text focus:outline-none focus:ring-2 focus:ring-brand-soft focus:border-brand-primary"
                  />
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-brand-plum cursor-pointer">
                  <input
                    type="checkbox"
                    checked={setActiveOnUpload}
                    onChange={(e) => setSetActiveOnUpload(e.target.checked)}
                    className="rounded border-brand-border text-brand-primary focus:ring-brand-soft"
                  />
                  Set as my Active Resume immediately
                </label>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setSelectedFile(null);
                    setUploadTitle('');
                    setUploadError('');
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  disabled={uploading}
                >
                  Clear
                </Button>
                <Button type="submit" loading={uploading}>
                  <Upload className="w-4 h-4" />
                  {uploading ? `Uploading ${uploadProgress}%` : 'Save to Library'}
                </Button>
              </div>
            </div>
          )}

          {uploading && (
            <div className="w-full h-2 rounded-full bg-brand-light overflow-hidden">
              <div
                className="h-full bg-brand-primary transition-all duration-200"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          )}
        </form>
      </Card>

      {/* Saved Resumes List */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-bold text-brand-plum">Your Saved Resumes</h2>
          {libraryResumes.length > 0 && (
            <span className="text-xs text-brand-muted">
              Only one resume is Active at a time. Previous versions keep their history intact.
            </span>
          )}
        </div>

        {libraryLoading && libraryResumes.length === 0 ? (
          <Card className="py-12 text-center text-sm text-brand-muted">
            Loading your resume library...
          </Card>
        ) : libraryResumes.length === 0 ? (
          <Card>
            <EmptyState
              icon={FileText}
              title="No resumes in your library yet"
              description="Upload a PDF or DOCX resume above (or create one in Resume Creator). Once uploaded, it becomes your Active Resume across every AI tool."
              action={
                <Link to="/resume-creator">
                  <Button variant="outline" size="sm">
                    <FilePlus2 className="w-4 h-4" />
                    Open Resume Creator
                  </Button>
                </Link>
              }
            />
          </Card>
        ) : (
          <div className="space-y-3">
            {libraryResumes.map((item) => {
              const isActive = item.isActive;
              return (
                <Card
                  key={item.id}
                  highlighted={isActive}
                  padding="p-5"
                  className="transition-all"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div
                        className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                          isActive
                            ? 'bg-pink-gradient text-white shadow-sm'
                            : 'bg-brand-light text-brand-deep'
                        }`}
                      >
                        <FileText className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-[15px] font-bold text-brand-plum truncate">
                            {item.title}
                          </h3>
                          {isActive && (
                            <Badge tone="success" className="gap-1">
                              <CheckCircle2 className="w-3 h-3" />
                              Active Resume
                            </Badge>
                          )}
                          <Badge tone="primary">v{item.version || 1}</Badge>
                          <Badge tone="neutral">
                            {item.sourceType === 'upload'
                              ? (item.fileType || 'FILE').toUpperCase()
                              : 'BUILDER'}
                          </Badge>
                        </div>

                        <div className="flex items-center gap-x-4 gap-y-1 flex-wrap mt-1.5 text-xs text-brand-muted">
                          {item.originalFilename && (
                            <span className="truncate max-w-[260px]">{item.originalFilename}</span>
                          )}
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5" />
                            {formatDate(item.createdAt)}
                          </span>
                          {item.sourceType === 'upload' && (
                            <span>{formatBytes(item.fileSize)}</span>
                          )}
                          {item.wordCount > 0 && (
                            <span className="inline-flex items-center gap-1">
                              <BookOpen className="w-3.5 h-3.5" />
                              {item.wordCount} words
                            </span>
                          )}
                          {item.pageCount ? <span>{item.pageCount} page{item.pageCount === 1 ? '' : 's'}</span> : null}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap shrink-0">
                      {!isActive && (
                        <Button
                          size="sm"
                          loading={activatingId === item.id}
                          onClick={() => handleActivate(item)}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Set Active
                        </Button>
                      )}
                      <Button variant="outline" size="sm" onClick={() => openPreview(item)}>
                        <Eye className="w-3.5 h-3.5" />
                        Preview
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => openVersionModal(item)}>
                        <GitBranchPlus className="w-3.5 h-3.5" />
                        New Version
                      </Button>
                      <Button variant="ghost" size="icon" title="Rename" onClick={() => openRename(item)}>
                        <Pencil className="w-4 h-4 text-brand-muted hover:text-brand-deep" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        title="Delete"
                        onClick={() => setDeleteTarget(item)}
                      >
                        <Trash2 className="w-4 h-4 text-brand-error" />
                      </Button>
                    </div>
                  </div>

                  {isActive && (
                    <div className="mt-4 pt-3.5 border-t border-brand-soft/60 flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-semibold text-brand-deep mr-1">
                        Ready to use in:
                      </span>
                      <Link
                        to="/resume-analyzer"
                        className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-white text-brand-deep border border-brand-soft hover:bg-brand-primary hover:text-white transition-colors inline-flex items-center gap-1"
                      >
                        <ScanSearch className="w-3 h-3" /> Analyzer
                      </Link>
                      <Link
                        to="/job-matcher"
                        className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-white text-brand-deep border border-brand-soft hover:bg-brand-primary hover:text-white transition-colors inline-flex items-center gap-1"
                      >
                        <Target className="w-3 h-3" /> Job Matcher
                      </Link>
                      <Link
                        to="/career-gap"
                        className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-white text-brand-deep border border-brand-soft hover:bg-brand-primary hover:text-white transition-colors"
                      >
                        Career Gap
                      </Link>
                      <Link
                        to="/career-roadmap"
                        className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-white text-brand-deep border border-brand-soft hover:bg-brand-primary hover:text-white transition-colors"
                      >
                        Roadmap
                      </Link>
                      <Link
                        to="/mock-interview"
                        className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-white text-brand-deep border border-brand-soft hover:bg-brand-primary hover:text-white transition-colors"
                      >
                        Mock Interview
                      </Link>
                      <Link
                        to="/portfolio"
                        className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-white text-brand-deep border border-brand-soft hover:bg-brand-primary hover:text-white transition-colors"
                      >
                        Portfolio
                      </Link>
                      <Link
                        to="/company-research"
                        className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-white text-brand-deep border border-brand-soft hover:bg-brand-primary hover:text-white transition-colors"
                      >
                        Research
                      </Link>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Preview Modal */}
      <Modal
        open={Boolean(previewItem)}
        onClose={() => setPreviewItem(null)}
        title={previewItem?.title || 'Resume Preview'}
        subtitle={
          previewItem
            ? `Version v${previewItem.version || 1} · ${previewItem.originalFilename || 'Created in Builder'} · ${previewItem.wordCount || 0} words`
            : ''
        }
        maxWidth="max-w-2xl"
        footer={
          <Button variant="outline" size="sm" onClick={() => setPreviewItem(null)}>
            Close
          </Button>
        }
      >
        {previewLoading ? (
          <div className="py-8 text-center text-sm text-brand-muted">
            Loading extracted resume preview...
          </div>
        ) : previewError ? (
          <div className="text-xs text-brand-error bg-rose-50 border border-rose-200 rounded-xl p-3">
            {previewError}
          </div>
        ) : previewItem?.previewText ? (
          <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-brand-text bg-brand-blush/50 border border-brand-border rounded-xl p-4 max-h-[55vh] overflow-y-auto">
            {previewItem.previewText}
          </pre>
        ) : (
          <div className="py-6 text-center text-xs text-brand-muted">
            No readable text preview is available for this resume.
          </div>
        )}
      </Modal>

      {/* Rename Modal */}
      <Modal
        open={Boolean(renameTarget)}
        onClose={() => setRenameTarget(null)}
        title="Rename Resume"
        subtitle="Update how this resume is displayed in your library."
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setRenameTarget(null)}>
              Cancel
            </Button>
            <Button size="sm" loading={renaming} onClick={handleRenameSubmit}>
              Save Name
            </Button>
          </>
        }
      >
        <form onSubmit={handleRenameSubmit}>
          <label className="block text-xs font-semibold text-brand-plum mb-1.5">
            Resume Title
          </label>
          <input
            type="text"
            autoFocus
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            maxLength={140}
            className="w-full px-3.5 py-2.5 rounded-[11px] border border-brand-border text-sm text-brand-text focus:outline-none focus:ring-2 focus:ring-brand-soft focus:border-brand-primary"
          />
        </form>
      </Modal>

      {/* Upload New Version Modal */}
      <Modal
        open={Boolean(versionTarget)}
        onClose={() => setVersionTarget(null)}
        title={`Upload New Version`}
        subtitle={
          versionTarget
            ? `Creates a new version linked to "${versionTarget.title}" (v${versionTarget.version || 1}). Your previous version and historical reports will remain untouched.`
            : ''
        }
        maxWidth="max-w-lg"
        footer={
          <>
            <Button
              variant="outline"
              size="sm"
              disabled={versionUploading}
              onClick={() => setVersionTarget(null)}
            >
              Cancel
            </Button>
            <Button size="sm" loading={versionUploading} onClick={handleVersionSubmit}>
              <GitBranchPlus className="w-3.5 h-3.5" />
              {versionUploading ? `Uploading ${versionProgress}%` : 'Upload New Version'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleVersionSubmit} className="space-y-4">
          <div
            onClick={() => versionFileInputRef.current?.click()}
            className="cursor-pointer rounded-xl border-2 border-dashed border-brand-soft bg-brand-blush/50 p-5 text-center hover:border-brand-primary transition-colors"
          >
            <input
              ref={versionFileInputRef}
              type="file"
              accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              className="hidden"
              onChange={(e) => {
                setVersionError('');
                const f = e.target.files?.[0];
                const err = validateResumeFile(f);
                if (err) {
                  setVersionFile(null);
                  setVersionError(err);
                } else {
                  setVersionFile(f);
                }
              }}
            />
            <Upload className="w-5 h-5 text-brand-primary mx-auto mb-2" />
            {versionFile ? (
              <p className="text-xs font-bold text-brand-plum">
                {versionFile.name} ({formatBytes(versionFile.size)})
              </p>
            ) : (
              <p className="text-xs font-medium text-brand-plum">
                Click to select updated PDF or DOCX (max 5 MB)
              </p>
            )}
          </div>

          {versionError && (
            <div className="text-xs text-brand-error bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
              {versionError}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-brand-plum mb-1">
              Version Display Name
            </label>
            <input
              type="text"
              value={versionTitle}
              onChange={(e) => setVersionTitle(e.target.value)}
              maxLength={140}
              className="w-full px-3.5 py-2 rounded-[11px] border border-brand-border text-sm text-brand-text focus:outline-none focus:ring-2 focus:ring-brand-soft focus:border-brand-primary"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-brand-plum cursor-pointer">
            <input
              type="checkbox"
              checked={versionSetActive}
              onChange={(e) => setVersionSetActive(e.target.checked)}
              className="rounded border-brand-border text-brand-primary focus:ring-brand-soft"
            />
            Make this new version my Active Resume
          </label>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Resume"
        subtitle="This removes the stored file from your private library."
        maxWidth="max-w-md"
        footer={
          <>
            <Button
              variant="outline"
              size="sm"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button variant="danger" size="sm" loading={deleting} onClick={handleDeleteConfirm}>
              Delete Resume
            </Button>
          </>
        }
      >
        <p className="text-sm text-brand-text leading-relaxed">
          Are you sure you want to delete{' '}
          <span className="font-bold text-brand-plum">
            {deleteTarget?.title} (v{deleteTarget?.version || 1})
          </span>
          ? Historical analysis and job match reports will keep their saved snapshots.
        </p>
        {deleteTarget?.isActive && libraryResumes.length > 1 && (
          <p className="text-xs text-brand-deep bg-brand-light/70 rounded-xl px-3 py-2 mt-3">
            Since this is your Active Resume, your newest remaining resume will automatically become
            Active.
          </p>
        )}
      </Modal>
    </div>
  );
}
