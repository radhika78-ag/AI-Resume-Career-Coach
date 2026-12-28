import React, { useState, useEffect, useCallback } from 'react';
import {
  Map,
  AlertCircle,
  RefreshCw,
  CheckCircle2,
  Clock,
  Circle,
  Sparkles,
  ChevronDown,
  ChevronUp,
  BookOpen,
  FolderGit2,
} from 'lucide-react';
import { backendApi } from '../services/apiService';
import { useApp } from '../context/AppContext';
import PageHeader from '../components/common/PageHeader';
import Card from '../components/common/Card';
import Badge from '../components/common/Badge';
import Button from '../components/common/Button';
import EmptyState from '../components/common/EmptyState';
import ProgressBar from '../components/common/ProgressBar';
import ActiveResumeBanner from '../components/common/ActiveResumeBanner';

export default function CareerRoadmap() {
  const { user, activeLibraryResume, addToast } = useApp();

  const [overrideResumeId, setOverrideResumeId] = useState('');
  const [targetRole, setTargetRole] = useState(user.targetCareer || '');
  const [skillLevel, setSkillLevel] = useState('Intermediate Beginner');
  const [targetDuration, setTargetDuration] = useState('6 Months');
  const [dailyStudyTime, setDailyStudyTime] = useState('2 Hours / Day');

  const [roadmaps, setRoadmaps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [savingPhaseId, setSavingPhaseId] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!targetRole && user.targetCareer) setTargetRole(user.targetCareer);
  }, [user.targetCareer, targetRole]);

  const loadRoadmaps = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await backendApi.listRoadmaps();
      const list = Array.isArray(res?.roadmaps) ? res.roadmaps : [];
      setRoadmaps(list);
      if (list[0]?.phases?.[0]?.id) setExpandedId(list[0].phases[0].id);
    } catch (err) {
      setError(err.message || 'Failed to load career roadmaps from the server.');
      setRoadmaps([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRoadmaps();
  }, [loadRoadmaps]);

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!targetRole.trim()) {
      setError('Please enter a target career role first.');
      return;
    }
    setGenerating(true);
    setError('');
    try {
      const res = await backendApi.generateCareerRoadmap({
        resumeId: overrideResumeId || undefined,
        targetRole: targetRole.trim(),
        skillLevel,
        targetDuration,
        dailyStudyTime,
      });
      if (res?.roadmap) {
        setRoadmaps((prev) => [res.roadmap, ...prev]);
        setExpandedId(res.roadmap.phases?.[0]?.id || null);
        addToast('Personalized career roadmap generated and saved!', 'success');
      }
    } catch (err) {
      setError(err.message || 'Failed to generate career roadmap.');
      addToast(err.message || 'Roadmap generation failed.', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const activeRoadmap = roadmaps[0] || null;

  const togglePhaseCompleted = async (phase) => {
    if (!activeRoadmap) return;
    setSavingPhaseId(phase.id);
    const nextStatus = phase.status === 'completed' ? 'in-progress' : 'completed';
    const nextPhases = (activeRoadmap.phases || []).map((p) =>
      p.id === phase.id
        ? { ...p, status: nextStatus, progress: nextStatus === 'completed' ? 100 : 50 }
        : p
    );
    try {
      const res = await backendApi.updateRoadmapPhases(activeRoadmap.id, nextPhases);
      if (res?.roadmap) {
        setRoadmaps((prev) =>
          prev.map((rm) => (rm.id === res.roadmap.id ? res.roadmap : rm))
        );
      }
      addToast(
        nextStatus === 'completed'
          ? `Completed "${phase.title}"!`
          : `Moved "${phase.title}" back to In Progress.`,
        'success'
      );
    } catch (err) {
      addToast(err.message || 'Could not update milestone progress.', 'error');
    } finally {
      setSavingPhaseId(null);
    }
  };

  const hasResume = Boolean(activeLibraryResume || overrideResumeId);

  return (
    <div className="space-y-6">
      <PageHeader
        label="Career Development"
        title="AI Career Roadmap"
        description="Generates a tailored milestone plan based on the skills already present in your Active Resume and your profile goals."
      />

      <ActiveResumeBanner
        selectedResumeId={overrideResumeId}
        onChangeResumeId={setOverrideResumeId}
        featureLabel="Career Roadmap"
      />

      {/* Generator Form */}
      <Card>
        <form onSubmit={handleGenerate} className="space-y-4">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="sm:col-span-2 lg:col-span-1">
              <label className="block text-xs font-semibold text-brand-plum mb-1.5">Target Career *</label>
              <input
                type="text"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="e.g., Java Developer"
                className="w-full px-3 py-2 text-sm rounded-[11px] border border-brand-border bg-brand-blush/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-soft"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-brand-plum mb-1.5">Current Level</label>
              <select
                value={skillLevel}
                onChange={(e) => setSkillLevel(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-[11px] border border-brand-border bg-brand-blush/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-soft"
              >
                <option>Absolute Beginner</option>
                <option>Intermediate Beginner</option>
                <option>Intermediate</option>
                <option>Job-Ready Refresher</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-brand-plum mb-1.5">Target Duration</label>
              <select
                value={targetDuration}
                onChange={(e) => setTargetDuration(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-[11px] border border-brand-border bg-brand-blush/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-soft"
              >
                <option>3 Months</option>
                <option>6 Months</option>
                <option>9 Months</option>
                <option>12 Months</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-brand-plum mb-1.5">Daily Time</label>
              <select
                value={dailyStudyTime}
                onChange={(e) => setDailyStudyTime(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-[11px] border border-brand-border bg-brand-blush/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-soft"
              >
                <option>1 Hour / Day</option>
                <option>2 Hours / Day</option>
                <option>3-4 Hours / Day</option>
                <option>Weekends Only</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11px] text-brand-muted">
              Skills already proven in your Active Resume are automatically recognized.
            </span>
            <Button type="submit" loading={generating} disabled={!hasResume || generating}>
              <Sparkles className="w-4 h-4" />
              {generating ? 'Building Roadmap...' : 'Generate Personalized Roadmap'}
            </Button>
          </div>
        </form>
      </Card>

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#FDECEF] border border-[#F7CBD2] text-xs text-[#9C2F3D]">
          <div className="flex items-center gap-2 font-medium">
            <AlertCircle className="w-4 h-4 text-brand-error shrink-0" />
            <span>{error}</span>
          </div>
          <Button variant="outline" size="sm" onClick={loadRoadmaps}>
            <RefreshCw className="w-3.5 h-3.5" /> Retry
          </Button>
        </div>
      )}

      {loading ? (
        <Card className="py-12 text-center text-sm text-brand-muted">
          Loading your career roadmap...
        </Card>
      ) : !activeRoadmap ? (
        <Card>
          <EmptyState
            icon={Map}
            title="Your personalized roadmap will appear here."
            description="Generate your first roadmap above using your Active Resume and career target."
          />
        </Card>
      ) : (
        <div className="space-y-4">
          <Card highlighted className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-extrabold text-brand-plum">{activeRoadmap.targetRole}</h3>
              <p className="text-xs text-brand-muted mt-0.5">
                {activeRoadmap.skillLevel} · {activeRoadmap.targetDuration} · {activeRoadmap.dailyStudyTime}
              </p>
            </div>
            <div className="w-full sm:w-52">
              <ProgressBar value={activeRoadmap.overallProgress || 0} showLabel />
            </div>
          </Card>

          {(activeRoadmap.phases || []).map((phase, idx) => {
            const isDone = phase.status === 'completed';
            const isProgress = phase.status === 'in-progress';
            const expanded = expandedId === phase.id;
            return (
              <Card key={phase.id || idx} padding="p-0" className="overflow-hidden">
                <div
                  onClick={() => setExpandedId(expanded ? null : phase.id)}
                  className="p-5 flex items-center justify-between gap-4 cursor-pointer hover:bg-brand-blush/35 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {isDone ? (
                      <CheckCircle2 className="w-5 h-5 text-brand-success shrink-0" />
                    ) : isProgress ? (
                      <Clock className="w-5 h-5 text-brand-primary shrink-0" />
                    ) : (
                      <Circle className="w-5 h-5 text-brand-soft shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-brand-primary">
                          {phase.phase || `Phase ${idx + 1}`}
                        </span>
                        {phase.duration && (
                          <span className="text-[11px] text-brand-muted">· {phase.duration}</span>
                        )}
                      </div>
                      <h4 className="text-sm font-bold text-brand-plum truncate">{phase.title}</h4>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <Badge tone={isDone ? 'success' : isProgress ? 'warning' : 'neutral'}>
                      {isDone ? 'Completed' : isProgress ? 'In Progress' : 'Upcoming'}
                    </Badge>
                    {expanded ? (
                      <ChevronUp className="w-4 h-4 text-brand-muted" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-brand-muted" />
                    )}
                  </div>
                </div>

                {expanded && (
                  <div className="px-5 pb-5 pt-2 border-t border-brand-border bg-brand-blush/25 space-y-4">
                    <ProgressBar value={isDone ? 100 : phase.progress || 0} height="h-1.5" />
                    <div className="grid md:grid-cols-2 gap-4 text-xs">
                      {(phase.topics || []).length > 0 && (
                        <div>
                          <div className="font-bold text-brand-plum mb-1.5">Learning Topics</div>
                          <ul className="space-y-1 list-disc pl-4 text-brand-text">
                            {phase.topics.map((t, i) => <li key={i}>{t}</li>)}
                          </ul>
                        </div>
                      )}
                      {(phase.projects || []).length > 0 && (
                        <div>
                          <div className="font-bold text-brand-plum mb-1.5 flex items-center gap-1.5">
                            <FolderGit2 className="w-3.5 h-3.5 text-brand-primary" />
                            Practice Projects
                          </div>
                          <ul className="space-y-1 list-disc pl-4 text-brand-text">
                            {phase.projects.map((p, i) => <li key={i}>{p}</li>)}
                          </ul>
                        </div>
                      )}
                    </div>
                    {(phase.resources || []).length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {phase.resources.map((r, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-brand-border text-[11px] font-medium text-brand-deep"
                          >
                            <BookOpen className="w-3 h-3" /> {r.title}
                            {r.type && <span className="text-brand-muted">({r.type})</span>}
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="pt-1">
                      <Button
                        size="sm"
                        variant={isDone ? 'outline' : 'success'}
                        loading={savingPhaseId === phase.id}
                        onClick={() => togglePhaseCompleted(phase)}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {isDone ? 'Mark as In Progress' : 'Mark as Completed'}
                      </Button>
                    </div>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
