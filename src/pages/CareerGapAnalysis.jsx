import React, { useState, useEffect, useCallback } from 'react';
import {
  GitCompareArrows,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  BookOpen,
  XCircle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { backendApi } from '../services/apiService';
import PageHeader from '../components/common/PageHeader';
import Card from '../components/common/Card';
import Badge from '../components/common/Badge';
import Button from '../components/common/Button';
import ProgressBar from '../components/common/ProgressBar';
import CircularProgress from '../components/common/CircularProgress';
import EmptyState from '../components/common/EmptyState';
import ActiveResumeBanner from '../components/common/ActiveResumeBanner';
import RecommendedProjectsSection from '../components/careerGap/RecommendedProjectsSection';
import RecommendedCertificationsSection from '../components/careerGap/RecommendedCertificationsSection';

export default function CareerGapAnalysis() {
  const { user, activeLibraryResume, learningGapIds, setLearningGapIds, addToast } = useApp();

  const [overrideResumeId, setOverrideResumeId] = useState('');
  const [targetRole, setTargetRole] = useState(user.targetCareer || '');
  const [loading, setLoading] = useState(false);
  const [hydrating, setHydrating] = useState(true);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [gapAnalysisId, setGapAnalysisId] = useState(null);
  const [usedResume, setUsedResume] = useState(null);

  // Recommended Projects state
  const [recommendedProjects, setRecommendedProjects] = useState([]);
  const [projectsGenerating, setProjectsGenerating] = useState(false);
  const [projectsError, setProjectsError] = useState('');
  const [updatingProjectId, setUpdatingProjectId] = useState(null);

  // Recommended Certifications state
  const [recommendedCerts, setRecommendedCerts] = useState([]);
  const [certsGenerating, setCertsGenerating] = useState(false);
  const [certsError, setCertsError] = useState('');

  useEffect(() => {
    if (!targetRole && user.targetCareer) setTargetRole(user.targetCareer);
  }, [user.targetCareer, targetRole]);

  const hydrateLatest = useCallback(async () => {
    setHydrating(true);
    try {
      const res = await backendApi.getLatestCareerGap();
      if (res?.gap) {
        setResult(res.gap);
        setGapAnalysisId(res.gap.id || null);
        setUsedResume(res.usedResume || null);
        if (res.gap.targetRole) {
          setTargetRole((prev) => prev || res.gap.targetRole);
        }
      }
      setRecommendedProjects(Array.isArray(res?.projects) ? res.projects : []);
      setRecommendedCerts(Array.isArray(res?.certifications) ? res.certifications : []);
    } catch {
      // Keep UI clean; user can still run a new analysis
    } finally {
      setHydrating(false);
    }
  }, []);

  useEffect(() => {
    hydrateLatest();
  }, [hydrateLatest]);

  const handleAnalyze = async (e) => {
    e.preventDefault();
    if (!targetRole.trim()) {
      setError('Please enter a target career role.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await backendApi.runCareerGap({
        resumeId: overrideResumeId || undefined,
        targetRole: targetRole.trim(),
      });
      setResult(res.gap);
      setGapAnalysisId(res.gapAnalysisId || res.gap?.id || null);
      setUsedResume(res.usedResume);
      addToast('Career gap analysis completed and saved!', 'success');
    } catch (err) {
      setError(err.message || 'Could not generate career gap analysis.');
      addToast(err.message || 'Gap analysis failed.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateProjects = async () => {
    setProjectsGenerating(true);
    setProjectsError('');
    try {
      const res = await backendApi.generateRecommendedProjects({
        resumeId: overrideResumeId || undefined,
        gapAnalysisId: gapAnalysisId || undefined,
        targetRole: targetRole.trim() || result?.targetRole || undefined,
        missingSkills: result?.missingSkills || [],
      });
      const added = Array.isArray(res?.projects) ? res.projects : [];
      setRecommendedProjects((prev) => [...added, ...prev]);
      addToast(`Added ${added.length} personalized project recommendations!`, 'success');
    } catch (err) {
      setProjectsError(err.message || 'Could not generate project recommendations.');
      addToast(err.message || 'Project recommendation failed.', 'error');
    } finally {
      setProjectsGenerating(false);
    }
  };

  const handleProjectStatusChange = async (id, nextStatus) => {
    setUpdatingProjectId(id);
    try {
      const res = await backendApi.updateRecommendedProjectStatus(id, nextStatus);
      if (res?.project) {
        setRecommendedProjects((prev) =>
          prev.map((p) => (p.id === id ? res.project : p))
        );
        addToast(`Project marked as ${nextStatus}.`, 'success');
      }
    } catch (err) {
      addToast(err.message || 'Could not update project status.', 'error');
    } finally {
      setUpdatingProjectId(null);
    }
  };

  const handleDeleteProject = async (id) => {
    try {
      await backendApi.deleteRecommendedProject(id);
      setRecommendedProjects((prev) => prev.filter((p) => p.id !== id));
      addToast('Recommended project removed.', 'info');
    } catch (err) {
      addToast(err.message || 'Could not remove recommended project.', 'error');
    }
  };

  const handleGenerateCertifications = async () => {
    setCertsGenerating(true);
    setCertsError('');
    try {
      const res = await backendApi.generateRecommendedCertifications({
        resumeId: overrideResumeId || undefined,
        gapAnalysisId: gapAnalysisId || undefined,
        targetRole: targetRole.trim() || result?.targetRole || undefined,
        missingSkills: result?.missingSkills || [],
      });
      const added = Array.isArray(res?.certifications) ? res.certifications : [];
      setRecommendedCerts((prev) => [...added, ...prev]);
      addToast(`Added ${added.length} certification & course recommendations!`, 'success');
    } catch (err) {
      setCertsError(err.message || 'Could not generate certification recommendations.');
      addToast(err.message || 'Certification recommendation failed.', 'error');
    } finally {
      setCertsGenerating(false);
    }
  };

  const handleDeleteCertification = async (id) => {
    try {
      await backendApi.deleteRecommendedCertification(id);
      setRecommendedCerts((prev) => prev.filter((c) => c.id !== id));
      addToast('Recommendation removed.', 'info');
    } catch (err) {
      addToast(err.message || 'Could not remove recommendation.', 'error');
    }
  };

  const toggleLearning = (id) => {
    setLearningGapIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const hasResume = Boolean(activeLibraryResume || overrideResumeId);
  const canGenerateExtras = hasResume && Boolean(targetRole.trim() || result?.targetRole);

  return (
    <div className="space-y-6">
      <PageHeader
        label="Career Intelligence"
        title="Discover What's Missing Between You and Your Dream Job."
        description="Uses the actual skills, education, and experience extracted from your Active Resume to uncover gaps against your chosen target role."
      />

      <ActiveResumeBanner
        selectedResumeId={overrideResumeId}
        onChangeResumeId={setOverrideResumeId}
        featureLabel="Career Gap Analysis"
      />

      <Card>
        <form onSubmit={handleAnalyze} className="flex flex-col sm:flex-row sm:items-end gap-4">
          <div className="flex-1">
            <label className="block text-xs font-semibold text-brand-plum mb-1.5">
              Target Career Role *
            </label>
            <input
              type="text"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              placeholder="e.g., Java Backend Developer, Frontend Engineer, Data Analyst"
              maxLength={140}
              className="w-full px-3.5 py-2.5 text-sm rounded-[11px] border border-brand-border bg-brand-blush/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-soft"
            />
          </div>
          <Button type="submit" loading={loading} disabled={!hasResume || loading}>
            <Sparkles className="w-4 h-4" />
            {loading ? 'Analyzing Gaps...' : 'Analyze Skill Gaps'}
          </Button>
        </form>
        {error && (
          <div className="mt-3 flex items-start gap-2 px-4 py-3 rounded-xl bg-[#FDECEF] border border-[#F7CBD2] text-xs text-[#9C2F3D]">
            <AlertCircle className="w-4 h-4 text-brand-error shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </Card>

      {hydrating ? (
        <Card className="py-10 text-center text-xs text-brand-muted">
          <div className="w-6 h-6 rounded-full border-2 border-brand-soft border-t-brand-primary animate-spin mx-auto mb-2.5" />
          Loading your saved Career Gap Analysis...
        </Card>
      ) : !result ? (
        <Card>
          <EmptyState
            icon={GitCompareArrows}
            title="Ready to analyze your skill gaps"
            description="Enter your target career role above and click Analyze Skill Gaps to compare your Active Resume against real role expectations."
          />
        </Card>
      ) : (
        <div className="space-y-6">
          {/* Readiness & Overview */}
          <Card highlighted className="grid md:grid-cols-[auto_1fr] gap-6 items-center">
            <div className="flex justify-center">
              <CircularProgress value={result.readinessEstimate || 0} size={126} strokeWidth={10} label="Readiness" />
            </div>
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-extrabold text-brand-plum">
                  {result.targetRole}
                </h2>
                {usedResume && (
                  <Badge tone="pink">
                    Based on {usedResume.title} · v{usedResume.version || 1}
                  </Badge>
                )}
              </div>
              <p className="text-sm text-brand-text leading-relaxed">{result.summary}</p>
            </div>
          </Card>

          {/* Chart & Missing Skills */}
          <div className="grid lg:grid-cols-12 gap-5">
            {(result.comparisonChart || []).length > 0 && (
              <Card className="lg:col-span-7 space-y-3">
                <h3 className="text-sm font-bold text-brand-plum">
                  Current Evidence vs. Target Role Expectations
                </h3>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={result.comparisonChart} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#F1DDE5" />
                      <XAxis dataKey="skill" tick={{ fontSize: 11, fill: '#887783' }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#887783' }} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar dataKey="current" name="Your Resume" fill="#D65D8B" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="required" name="Target Level" fill="#F5B8CC" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            )}

            <Card className={`${(result.comparisonChart || []).length > 0 ? 'lg:col-span-5' : 'lg:col-span-12'} space-y-4`}>
              <div>
                <h3 className="text-sm font-bold text-brand-plum flex items-center gap-2 mb-2.5">
                  <XCircle className="w-4 h-4 text-brand-error" />
                  Missing Skills ({result.missingSkills?.length || 0})
                </h3>
                {(result.missingSkills || []).length === 0 ? (
                  <p className="text-xs text-brand-muted">No major missing skills identified.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {result.missingSkills.map((s) => (
                      <Badge key={s} tone="error">{s}</Badge>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-brand-border">
                <h3 className="text-sm font-bold text-brand-plum flex items-center gap-2 mb-2.5">
                  <CheckCircle2 className="w-4 h-4 text-brand-success" />
                  Detected in Your Resume ({result.currentSkills?.length || 0})
                </h3>
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {(result.currentSkills || []).map((s) => (
                    <div key={s.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-brand-plum">{s.name}</span>
                        <span className="text-brand-muted tabular-nums">{s.level}%</span>
                      </div>
                      <ProgressBar value={s.level} height="h-1.5" />
                      {s.evidence && <p className="text-[11px] text-brand-muted">{s.evidence}</p>}
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          </div>

          {/* Existing Actionable Gap Recommendations (Preserved Intact) */}
          {(result.recommendations || []).length > 0 && (
            <div className="space-y-3">
              <h3 className="text-base font-bold text-brand-plum">Actionable Gap Recommendations</h3>
              <div className="grid md:grid-cols-2 gap-4">
                {result.recommendations.map((rec) => {
                  const isLearning = learningGapIds.includes(rec.id);
                  return (
                    <Card key={rec.id} className="flex flex-col justify-between gap-3">
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="text-sm font-bold text-brand-plum">{rec.title}</h4>
                          <Badge
                            tone={
                              rec.priority === 'High'
                                ? 'error'
                                : rec.priority === 'Medium'
                                  ? 'warning'
                                  : 'neutral'
                            }
                          >
                            {rec.priority}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-brand-muted">
                          <span>{rec.category}</span>
                          {rec.duration && <span>· {rec.duration}</span>}
                        </div>
                        <p className="text-xs text-brand-text leading-relaxed">{rec.why}</p>
                        {(rec.resources || []).length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {rec.resources.map((r, i) => (
                              <span
                                key={i}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-brand-blush text-[10.5px] font-medium text-brand-deep border border-brand-border"
                              >
                                <BookOpen className="w-3 h-3" /> {r}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <Button
                        size="sm"
                        variant={isLearning ? 'success' : 'outline'}
                        onClick={() => toggleLearning(rec.id)}
                        className="w-fit"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {isLearning ? 'Marked as Learning' : 'Mark as Learning'}
                      </Button>
                    </Card>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* New Section 1: Recommended Projects (persisted & status-tracked) */}
      <div className="pt-2">
        <RecommendedProjectsSection
          projects={recommendedProjects}
          loading={hydrating}
          generating={projectsGenerating}
          error={projectsError}
          canGenerate={canGenerateExtras}
          updatingId={updatingProjectId}
          onGenerate={handleGenerateProjects}
          onRetry={handleGenerateProjects}
          onStatusChange={handleProjectStatusChange}
          onDelete={handleDeleteProject}
        />
      </div>

      {/* New Section 2: Recommended Certifications & Courses */}
      <div className="pt-2">
        <RecommendedCertificationsSection
          certifications={recommendedCerts}
          loading={hydrating}
          generating={certsGenerating}
          error={certsError}
          canGenerate={canGenerateExtras}
          onGenerate={handleGenerateCertifications}
          onRetry={handleGenerateCertifications}
          onDelete={handleDeleteCertification}
        />
      </div>
    </div>
  );
}
