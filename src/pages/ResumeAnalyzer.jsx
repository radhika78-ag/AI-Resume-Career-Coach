import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  ScanSearch,
  AlertCircle,
  RefreshCw,
  FileText,
  Upload,
  Trash2,
  X,
  Sparkles,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { backendApi } from '../services/apiService';
import { useApp } from '../context/AppContext';
import PageHeader from '../components/common/PageHeader';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import Badge from '../components/common/Badge';
import ProgressBar from '../components/common/ProgressBar';
import EmptyState from '../components/common/EmptyState';
import Modal from '../components/common/Modal';
import ActiveResumeBanner from '../components/common/ActiveResumeBanner';
import AnalysisReportView from '../components/analyzer/AnalysisReportView';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_EXT_REGEX = /\.(pdf|docx)$/i;

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getFileTypeLabel(file) {
  if (!file) return '';
  if (/\.pdf$/i.test(file.name) || file.type === 'application/pdf') return 'PDF Document';
  if (
    /\.docx$/i.test(file.name) ||
    file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    return 'DOCX Word Document';
  }
  return file.type || 'Document';
}

function formatDate(value) {
  if (!value) return '';
  const d = new Date(value.includes('T') ? value : value.replace(' ', 'T') + 'Z');
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function ResumeAnalyzer() {
  const { addToast, libraryResumes, activeLibraryResume, refreshResumeLibrary } = useApp();
  const fileInputRef = useRef(null);
  const uploadSectionRef = useRef(null);

  const [mode, setMode] = useState('active'); // 'active' | 'upload'
  const [analyses, setAnalyses] = useState([]);
  const [overrideResumeId, setOverrideResumeId] = useState('');
  const [activeAnalysis, setActiveAnalysis] = useState(null);

  const [selectedFile, setSelectedFile] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [fileError, setFileError] = useState('');

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [stageLabel, setStageLabel] = useState('');
  const [analysisError, setAnalysisError] = useState('');

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [anaRes] = await Promise.all([
        backendApi.listAnalyses(),
        refreshResumeLibrary(),
      ]);
      const history = Array.isArray(anaRes?.analyses) ? anaRes.analyses : [];
      setAnalyses(history);
    } catch (err) {
      setLoadError(err.message || 'Failed to load resume analysis data from the server.');
      setAnalyses([]);
    } finally {
      setLoading(false);
    }
  }, [refreshResumeLibrary]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const validateAndSelectFile = (file) => {
    setFileError('');
    setAnalysisError('');
    if (!file) return;

    if (!ALLOWED_EXT_REGEX.test(file.name)) {
      if (/\.doc$/i.test(file.name)) {
        setFileError(
          'Legacy .doc files are not supported. Please save your resume as a .docx or PDF file.'
        );
      } else {
        setFileError('Invalid file format. Please upload a PDF (.pdf) or Word (.docx) file.');
      }
      setSelectedFile(null);
      return;
    }

    if (file.size === 0) {
      setFileError('The selected file is empty. Please choose a valid resume file.');
      setSelectedFile(null);
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setFileError(
        `File is too large (${formatBytes(file.size)}). Maximum allowed size is 5 MB.`
      );
      setSelectedFile(null);
      return;
    }

    setSelectedFile(file);
  };

  const clearSelectedFile = () => {
    setSelectedFile(null);
    setFileError('');
    setAnalysisError('');
    setUploadProgress(0);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleAnalyzeUpload = async () => {
    if (!selectedFile) {
      setFileError('Please select or drop a PDF or DOCX resume first.');
      return;
    }

    setAnalyzing(true);
    setAnalysisError('');
    setFileError('');
    setUploadProgress(0);
    setStageLabel('Uploading resume securely...');

    try {
      const res = await backendApi.uploadAndAnalyzeResume(selectedFile, (pct) => {
        setUploadProgress(pct);
        if (pct >= 100) {
          setStageLabel('Extracting text & analyzing with Gemini AI...');
        }
      });

      if (res?.analysis) {
        setActiveAnalysis(res.analysis);
        setAnalyses((prev) => [res.analysis, ...prev.filter((a) => a.id !== res.analysis.id)]);
        clearSelectedFile();
        addToast(`Analysis complete! Overall score: ${res.analysis.overallScore}/100`, 'success');
      }
    } catch (err) {
      setAnalysisError(err.message || 'Could not analyze the uploaded resume. Please try again.');
      addToast(err.message || 'Resume analysis failed.', 'error');
    } finally {
      setAnalyzing(false);
      setStageLabel('');
      setUploadProgress(0);
    }
  };

  const handleAnalyzeActive = async () => {
    setAnalyzing(true);
    setAnalysisError('');
    setStageLabel('Reading your resume from library & analyzing with Gemini AI...');
    setUploadProgress(100);

    try {
      const res = await backendApi.analyzeActiveResume(overrideResumeId || undefined);
      if (res?.analysis) {
        setActiveAnalysis(res.analysis);
        setAnalyses((prev) => [res.analysis, ...prev.filter((a) => a.id !== res.analysis.id)]);
        addToast(`Analysis complete! Overall score: ${res.analysis.overallScore}/100`, 'success');
      }
    } catch (err) {
      setAnalysisError(err.message || 'Could not analyze your resume.');
      addToast(err.message || 'Resume analysis failed.', 'error');
    } finally {
      setAnalyzing(false);
      setStageLabel('');
      setUploadProgress(0);
    }
  };

  const handleConfirmDeleteAnalysis = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await backendApi.deleteAnalysis(deleteTarget.id);
      setAnalyses((prev) => prev.filter((a) => a.id !== deleteTarget.id));
      if (activeAnalysis?.id === deleteTarget.id) {
        setActiveAnalysis(null);
      }
      setDeleteTarget(null);
      addToast('Analysis report deleted.', 'info');
    } catch (err) {
      addToast(err.message || 'Failed to delete analysis report.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleAnalyzeAnother = () => {
    setActiveAnalysis(null);
    setAnalysisError('');
    setFileError('');
    setMode('active');
    uploadSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="space-y-6">
      <div className="no-print space-y-4">
        <PageHeader
          label="Resume Studio"
          title="Know How Strong Your Resume Really Is."
          description="Automatically analyze your Active Resume from the Central Resume Library — or switch to another saved version without uploading again."
        />
        <ActiveResumeBanner
          selectedResumeId={overrideResumeId}
          onChangeResumeId={setOverrideResumeId}
          featureLabel="Resume Analyzer"
        />
      </div>

      {loadError && (
        <div className="no-print flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#FDECEF] border border-[#F7CBD2] text-xs text-[#9C2F3D]">
          <div className="flex items-center gap-2 font-medium">
            <AlertCircle className="w-4 h-4 text-brand-error shrink-0" />
            <span>{loadError}</span>
          </div>
          <Button variant="outline" size="sm" onClick={loadData}>
            <RefreshCw className="w-3.5 h-3.5" /> Retry
          </Button>
        </div>
      )}

      {/* Upload & Saved Resume Analysis Section */}
      <div ref={uploadSectionRef} className="no-print">
        <Card className="space-y-5">
          {/* Mode Tabs */}
          <div className="flex flex-wrap gap-2 p-1 rounded-xl bg-brand-blush w-fit border border-brand-border">
            <button
              type="button"
              onClick={() => {
                setMode('active');
                setAnalysisError('');
                setFileError('');
              }}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] text-xs font-bold transition-all ${
                mode === 'active'
                  ? 'bg-white text-brand-deep shadow-soft border border-brand-border'
                  : 'text-brand-muted hover:text-brand-plum'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Active / Library Resume ({libraryResumes.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('upload');
                setAnalysisError('');
                setFileError('');
              }}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] text-xs font-bold transition-all ${
                mode === 'upload'
                  ? 'bg-white text-brand-deep shadow-soft border border-brand-border'
                  : 'text-brand-muted hover:text-brand-plum'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              One-Time File Check
            </button>
          </div>

          {mode === 'active' ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-2">
              <div className="space-y-1">
                <p className="text-sm font-bold text-brand-plum">
                  {activeLibraryResume || overrideResumeId
                    ? 'Ready to evaluate your resume without re-uploading.'
                    : 'Upload a resume in your Resume Library to begin.'}
                </p>
                <p className="text-xs text-brand-muted">
                  Each report is permanently linked to the exact resume title and version evaluated, so future updates never alter past scores.
                </p>
              </div>
              {activeLibraryResume || overrideResumeId ? (
                <Button loading={analyzing} disabled={analyzing} onClick={handleAnalyzeActive} className="shrink-0">
                  <ScanSearch className="w-4 h-4" />
                  {analyzing ? 'Analyzing...' : 'Analyze Resume Now'}
                </Button>
              ) : (
                <Link to="/resume-library" className="shrink-0">
                  <Button size="sm">
                    <Upload className="w-4 h-4" /> Open Resume Library
                  </Button>
                </Link>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {/* Hidden File Input */}
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                className="hidden"
                onChange={(e) => validateAndSelectFile(e.target.files?.[0])}
              />

              {/* Drag & Drop Dropzone */}
              {!selectedFile ? (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (!analyzing) setDragActive(true);
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setDragActive(false);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setDragActive(false);
                    if (analyzing) return;
                    validateAndSelectFile(e.dataTransfer.files?.[0]);
                  }}
                  onClick={() => !analyzing && fileInputRef.current?.click()}
                  className={`group rounded-2xl border-2 border-dashed p-8 sm:p-10 text-center cursor-pointer transition-all duration-200 ${
                    dragActive
                      ? 'border-brand-primary bg-brand-light/70 scale-[1.005]'
                      : 'border-brand-soft bg-gradient-to-b from-[#FFF5F8] to-white hover:border-brand-primary/70 hover:bg-brand-light/35'
                  }`}
                >
                  <div className="w-14 h-14 rounded-2xl bg-brand-light text-brand-primary flex items-center justify-center mx-auto mb-3.5 shadow-soft group-hover:scale-105 transition-transform">
                    <Upload className="w-6 h-6" />
                  </div>
                  <h3 className="text-base font-bold text-brand-plum">
                    Drag &amp; drop your resume here
                  </h3>
                  <p className="text-xs text-brand-muted mt-1 max-w-md mx-auto">
                    Text-based PDF or Word (.docx) files up to 5 MB. Temporary files are automatically deleted immediately after text extraction.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2 mt-3.5 mb-4">
                    <Badge tone="pink">PDF</Badge>
                    <Badge tone="pink">DOCX</Badge>
                    <Badge tone="neutral">Max 5 MB</Badge>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      fileInputRef.current?.click();
                    }}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Browse Files
                  </Button>
                </div>
              ) : (
                /* Selected File Preview Card */
                <div className="rounded-2xl border border-brand-soft bg-brand-blush/60 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-12 h-12 rounded-2xl bg-pink-gradient text-white flex items-center justify-center shrink-0 shadow-pink">
                      <FileText className="w-6 h-6" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-brand-plum truncate">
                        {selectedFile.name}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-brand-muted">
                        <Badge tone="pink">{getFileTypeLabel(selectedFile)}</Badge>
                        <span>{formatBytes(selectedFile.size)}</span>
                        <span className="inline-flex items-center gap-1 text-brand-success font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Ready to analyze
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={analyzing}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      Replace File
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={analyzing}
                      onClick={clearSelectedFile}
                      className="text-brand-error hover:bg-[#FDECEF]"
                    >
                      <X className="w-4 h-4" />
                      Remove
                    </Button>
                  </div>
                </div>
              )}

              {/* File Validation Error */}
              {fileError && (
                <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-[#FDECEF] border border-[#F7CBD2] text-xs text-[#9C2F3D]">
                  <AlertCircle className="w-4 h-4 text-brand-error shrink-0 mt-0.5" />
                  <span className="font-medium leading-relaxed">{fileError}</span>
                </div>
              )}

              {/* Action Row */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-[11px] text-brand-muted">
                  Only extracted resume text is sent to Gemini AI on the backend. Scanned image-only PDFs cannot be parsed without OCR.
                </p>
                <Button
                  onClick={handleAnalyzeUpload}
                  loading={analyzing}
                  disabled={!selectedFile || analyzing}
                >
                  <Sparkles className="w-4 h-4" />
                  {analyzing ? 'Analyzing Resume...' : 'Analyze One-Time File'}
                </Button>
              </div>
            </div>
          )}

          {/* Upload & Processing Progress */}
          {analyzing && (
            <div className="p-4 rounded-2xl bg-brand-light/55 border border-brand-soft space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-2 font-bold text-brand-deep">
                  <span className="w-3.5 h-3.5 border-2 border-brand-primary border-t-transparent rounded-full animate-spin" />
                  {stageLabel || 'Processing resume...'}
                </span>
                <span className="font-bold text-brand-plum tabular-nums">
                  {uploadProgress < 100 ? `${uploadProgress}% uploaded` : 'AI Review'}
                </span>
              </div>
              <ProgressBar
                value={uploadProgress < 100 ? uploadProgress : 100}
                color="gradient"
                height="h-2"
              />
            </div>
          )}

          {/* API Error Banner with Retry */}
          {analysisError && (
            <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-3 rounded-xl bg-[#FDECEF] border border-[#F7CBD2] text-xs text-[#9C2F3D]">
              <div className="flex items-start gap-2 max-w-2xl">
                <AlertCircle className="w-4 h-4 text-brand-error shrink-0 mt-0.5" />
                <span className="font-medium leading-relaxed">{analysisError}</span>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={mode === 'upload' ? handleAnalyzeUpload : handleAnalyzeActive}
                disabled={mode === 'upload' && !selectedFile}
              >
                <RefreshCw className="w-3.5 h-3.5" /> Retry
              </Button>
            </div>
          )}
        </Card>
      </div>

      {/* Active Analysis Results Dashboard */}
      {activeAnalysis && (
        <AnalysisReportView
          analysis={activeAnalysis}
          onAnalyzeAnother={handleAnalyzeAnother}
        />
      )}

      {/* Analysis History (Persisted in SQLite, scoped to logged-in user) */}
      <Card className="space-y-4 no-print">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-bold text-brand-plum">Analysis History</h3>
            <p className="text-xs text-brand-muted mt-0.5">
              Click any past report to open the full evaluation dashboard
            </p>
          </div>
          <Badge tone="neutral">{analyses.length} report{analyses.length === 1 ? '' : 's'}</Badge>
        </div>

        {loading ? (
          <div className="py-6 text-xs text-brand-muted">Loading analysis history...</div>
        ) : analyses.length === 0 ? (
          <EmptyState
            icon={ScanSearch}
            title="No resume analyses yet"
            description="Upload a PDF or DOCX resume above (or analyze a saved resume) to get your first real Gemini evaluation."
          />
        ) : (
          <div className="space-y-2.5">
            {analyses.map((item) => {
              const isSelected = activeAnalysis?.id === item.id;
              return (
                <div
                  key={item.id}
                  onClick={() => setActiveAnalysis(item)}
                  className={`p-4 rounded-xl border cursor-pointer transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isSelected
                      ? 'bg-brand-light/65 border-brand-primary shadow-soft'
                      : 'bg-brand-blush/45 border-brand-border hover:bg-white hover:border-brand-soft'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-white border border-brand-border flex items-center justify-center text-brand-primary shrink-0">
                      <FileText className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-brand-plum truncate">
                        {item.resumeTitleSnapshot || item.sourceName || 'Resume Analysis'}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-brand-muted mt-0.5">
                        <Badge tone={item.sourceType === 'upload' ? 'pink' : 'neutral'}>
                          {item.sourceType === 'upload' ? 'Uploaded File' : 'Library Resume'}
                        </Badge>
                        {item.resumeVersion && (
                          <Badge tone="neutral">v{item.resumeVersion}</Badge>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {formatDate(item.createdAt)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <div className="text-right">
                      <div className="text-xl font-extrabold text-brand-primary tabular-nums leading-none">
                        {item.overallScore}
                        <span className="text-xs font-semibold text-brand-muted">/100</span>
                      </div>
                      <div className="text-[10.5px] text-brand-muted mt-0.5">
                        ATS Est: {item.atsEstimate}%
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label="Delete analysis report"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteTarget(item);
                      }}
                      className="p-2 rounded-lg text-brand-muted hover:text-brand-error hover:bg-[#FDECEF] transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Analysis Report"
        subtitle={deleteTarget?.sourceName}
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="danger" size="sm" loading={deleting} onClick={handleConfirmDeleteAnalysis}>
              <Trash2 className="w-4 h-4" />
              Delete Report
            </Button>
          </>
        }
      >
        <p className="text-sm text-brand-muted leading-relaxed">
          This will permanently remove this analysis report from your history.
        </p>
      </Modal>
    </div>
  );
}
