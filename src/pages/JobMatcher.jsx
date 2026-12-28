import React, { useState, useEffect, useCallback } from 'react';
import {
  Target,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  AlertCircle,
  Trash2,
  Clock,
  Lightbulb,
  Award,
  FolderGit2,
} from 'lucide-react';
import { backendApi } from '../services/apiService';
import { useApp } from '../context/AppContext';
import PageHeader from '../components/common/PageHeader';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import Badge from '../components/common/Badge';
import ProgressBar from '../components/common/ProgressBar';
import CircularProgress from '../components/common/CircularProgress';
import EmptyState from '../components/common/EmptyState';
import ActiveResumeBanner from '../components/common/ActiveResumeBanner';

function formatDate(value) {
  if (!value) return '';
  const d = new Date(String(value).includes('T') ? value : String(value).replace(' ', 'T') + 'Z');
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export default function JobMatcher() {
  const { activeLibraryResume, addToast } = useApp();

  const [overrideResumeId, setOverrideResumeId] = useState('');
  const [jobRole, setJobRole] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [jobDescription, setJobDescription] = useState('');

  const [matching, setMatching] = useState(false);
  const [error, setError] = useState('');
  const [currentMatch, setCurrentMatch] = useState(null);

  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const res = await backendApi.listJobMatches();
      setHistory(Array.isArray(res?.matches) ? res.matches : []);
    } catch {
      setHistory([]);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleMatch = async (e) => {
    e.preventDefault();
    if (jobDescription.trim().length < 30) {
      setError('Please paste a job description (at least 30 characters) to compare.');
      return;
    }
    setMatching(true);
    setError('');
    try {
      const res = await backendApi.runJobMatch({
        resumeId: overrideResumeId || undefined,
        jobRole: jobRole.trim(),
        companyName: companyName.trim(),
        jobDescription: jobDescription.trim(),
      });
      if (res?.match) {
        setCurrentMatch(res.match);
        setHistory((prev) => [res.match, ...prev.filter((m) => m.id !== res.match.id)]);
        addToast(`Match complete: ${res.match.overallScore}% fit`, 'success');
      }
    } catch (err) {
      setError(err.message || 'Could not match resume against this job description.');
      addToast(err.message || 'Job match failed.', 'error');
    } finally {
      setMatching(false);
    }
  };

  const handleDeleteMatch = async (id) => {
    try {
      await backendApi.deleteJobMatch(id);
      setHistory((prev) => prev.filter((m) => m.id !== id));
      if (currentMatch?.id === id) setCurrentMatch(null);
      addToast('Match report deleted.', 'info');
    } catch (err) {
      addToast(err.message || 'Could not delete match report.', 'error');
    }
  };

  const hasResume = Boolean(activeLibraryResume || overrideResumeId);

  return (
    <div className="space-y-6">
      <PageHeader
        label="Career Intelligence"
        title="Discover How Well Your Resume Matches Your Dream Job."
        description="Your Active Resume is compared automatically — simply paste a job description below. No need to re-upload your CV."
      />

      <ActiveResumeBanner
        selectedResumeId={overrideResumeId}
        onChangeResumeId={setOverrideResumeId}
        featureLabel="Job Matcher"
      />

      <Card>
        <form onSubmit={handleMatch} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-brand-plum mb-1.5">
                Target Job Role (optional)
              </label>
              <input
                type="text"
                value={jobRole}
                onChange={(e) => setJobRole(e.target.value)}
                placeholder="e.g., Java Backend Developer"
                maxLength={140}
                className="w-full px-3.5 py-2.5 text-sm rounded-[11px] border border-brand-border bg-brand-blush/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-soft"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-brand-plum mb-1.5">
                Company Name (optional)
              </label>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="e.g., Acme Systems"
                maxLength={140}
                className="w-full px-3.5 py-2.5 text-sm rounded-[11px] border border-brand-border bg-brand-blush/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-soft"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-brand-plum mb-1.5">
              Job Description *
            </label>
            <textarea
              rows={6}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste the full job description, responsibilities, and required skills here..."
              className="w-full px-3.5 py-3 text-sm rounded-xl border border-brand-border bg-brand-blush/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-soft leading-relaxed"
            />
          </div>

          {error && (
            <div className="flex items-start gap-2 px-4 py-3 rounded-xl bg-[#FDECEF] border border-[#F7CBD2] text-xs text-[#9C2F3D]">
              <AlertCircle className="w-4 h-4 text-brand-error shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11px] text-brand-muted">
              Evaluated strictly against your saved resume text and the pasted job description.
            </span>
            <Button type="submit" loading={matching} disabled={!hasResume || matching}>
              <Sparkles className="w-4 h-4" />
              {matching ? 'Comparing with Gemini...' : 'Analyze Job Match'}
            </Button>
          </div>
        </form>
      </Card>

      {/* Match Results */}
      {currentMatch && (
        <div className="space-y-5">
          <Card highlighted className="grid md:grid-cols-[auto_1fr] gap-6 items-center">
            <div className="flex justify-center">
              <CircularProgress value={currentMatch.overallScore || 0} size={132} strokeWidth={11} label="Match" />
            </div>
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-extrabold text-brand-plum">
                  {currentMatch.jobRole || 'Job Match Report'}
                  {currentMatch.companyName ? ` · ${currentMatch.companyName}` : ''}
                </h2>
                <Badge tone="pink">
                  {currentMatch.resumeTitle || 'Resume'} · v{currentMatch.resumeVersion || 1}
                </Badge>
              </div>
              {currentMatch.summary && (
                <p className="text-sm text-brand-text leading-relaxed">{currentMatch.summary}</p>
              )}
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
                {(currentMatch.metrics || []).map((m) => (
                  <div key={m.label} className="bg-white/90 rounded-xl border border-brand-border p-3">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-semibold text-brand-plum">{m.label}</span>
                      <span className="font-bold text-brand-deep tabular-nums">{m.score}%</span>
                    </div>
                    <ProgressBar value={m.score} height="h-1.5" />
                    <div className="text-[10px] text-brand-muted mt-1">Weight: {m.weight}</div>
                  </div>
                ))}
              </div>
            </div>
          </Card>

          <div className="grid md:grid-cols-3 gap-4">
            <Card className="space-y-3">
              <h3 className="text-sm font-bold text-brand-plum flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-brand-success" />
                Matched Skills ({currentMatch.matchedSkills?.length || 0})
              </h3>
              {(currentMatch.matchedSkills || []).length === 0 ? (
                <p className="text-xs text-brand-muted">No exact matches identified.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {currentMatch.matchedSkills.map((s) => (
                    <Badge key={s} tone="success">{s}</Badge>
                  ))}
                </div>
              )}
            </Card>

            <Card className="space-y-3">
              <h3 className="text-sm font-bold text-brand-plum flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-brand-warning" />
                Partial Matches ({currentMatch.partialSkills?.length || 0})
              </h3>
              {(currentMatch.partialSkills || []).length === 0 ? (
                <p className="text-xs text-brand-muted">No partial matches flagged.</p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {currentMatch.partialSkills.map((p, i) => (
                    <li key={i} className="p-2 rounded-lg bg-[#FDF4E6]/70 border border-[#F6DFB5]">
                      <div className="font-bold text-[#915E15]">{p.skill}</div>
                      {p.note && <div className="text-brand-muted mt-0.5">{p.note}</div>}
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card className="space-y-3">
              <h3 className="text-sm font-bold text-brand-plum flex items-center gap-2">
                <XCircle className="w-4 h-4 text-brand-error" />
                Missing Skills ({currentMatch.missingSkills?.length || 0})
              </h3>
              {(currentMatch.missingSkills || []).length === 0 ? (
                <p className="text-xs text-brand-muted">No major missing skills found.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {currentMatch.missingSkills.map((s) => (
                    <Badge key={s} tone="error">{s}</Badge>
                  ))}
                </div>
              )}
            </Card>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <Card className="space-y-3">
              <h3 className="text-sm font-bold text-brand-plum flex items-center gap-2">
                <Lightbulb className="w-4 h-4 text-brand-primary" />
                Honest Improvement Suggestions
              </h3>
              <ul className="space-y-2 text-xs text-brand-text list-disc pl-4">
                {(currentMatch.improvementSuggestions || []).map((s, i) => (
                  <li key={i} className="leading-relaxed">{s}</li>
                ))}
              </ul>
              {(currentMatch.missingQualifications || []).length > 0 && (
                <div className="pt-2 border-t border-brand-border">
                  <div className="text-xs font-bold text-brand-plum mb-1.5">Missing Qualifications</div>
                  <ul className="space-y-1 text-xs text-brand-muted list-disc pl-4">
                    {currentMatch.missingQualifications.map((q, i) => <li key={i}>{q}</li>)}
                  </ul>
                </div>
              )}
            </Card>

            <Card className="space-y-4">
              {(currentMatch.recommendedProjects || []).length > 0 && (
                <div>
                  <h3 className="text-sm font-bold text-brand-plum flex items-center gap-2 mb-2">
                    <FolderGit2 className="w-4 h-4 text-brand-primary" />
                    Recommended Projects
                  </h3>
                  <ul className="space-y-1.5 text-xs text-brand-text list-disc pl-4">
                    {currentMatch.recommendedProjects.map((p, i) => <li key={i}>{p}</li>)}
                  </ul>
                </div>
              )}
              {(currentMatch.suggestedCertifications || []).length > 0 && (
                <div>
                  <h3 className="text-sm font-bold text-brand-plum flex items-center gap-2 mb-2">
                    <Award className="w-4 h-4 text-brand-primary" />
                    Suggested Certifications
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {currentMatch.suggestedCertifications.map((c, i) => (
                      <Badge key={i} tone="pink">{c}</Badge>
                    ))}
                  </div>
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* Saved Match History */}
      <Card className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-brand-plum">Job Match History</h3>
            <p className="text-xs text-brand-muted">Past comparisons preserve the exact resume version used.</p>
          </div>
          <Badge tone="neutral">{history.length} saved</Badge>
        </div>

        {historyLoading ? (
          <p className="text-xs text-brand-muted py-4">Loading match history...</p>
        ) : history.length === 0 ? (
          <EmptyState
            icon={Target}
            title="No job matches yet"
            description="Paste a job description above to compare it against your Active Resume."
          />
        ) : (
          <div className="space-y-2.5">
            {history.map((m) => (
              <div
                key={m.id}
                onClick={() => setCurrentMatch(m)}
                className={`p-4 rounded-xl border cursor-pointer transition-all flex items-center justify-between gap-3 ${
                  currentMatch?.id === m.id
                    ? 'bg-brand-light/65 border-brand-primary'
                    : 'bg-brand-blush/45 border-brand-border hover:bg-white'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-sm font-bold text-brand-plum truncate">
                    {m.jobRole || 'Untitled Role'}
                    {m.companyName ? ` · ${m.companyName}` : ''}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-brand-muted">
                    <Badge tone="pink">
                      {m.resumeTitle || 'Resume'} · v{m.resumeVersion || 1}
                    </Badge>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {formatDate(m.createdAt)}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-xl font-extrabold text-brand-primary tabular-nums">
                    {m.overallScore}%
                  </div>
                  <button
                    type="button"
                    aria-label="Delete match report"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteMatch(m.id);
                    }}
                    className="p-2 rounded-lg text-brand-muted hover:text-brand-error hover:bg-[#FDECEF]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
