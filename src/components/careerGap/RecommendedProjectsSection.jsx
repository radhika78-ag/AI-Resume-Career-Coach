import React, { useState } from 'react';
import {
  FolderGit2,
  Sparkles,
  Clock,
  Layers,
  ListChecks,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  RefreshCw,
  Trash2,
  CheckCircle2,
  CircleDashed,
  PlayCircle,
} from 'lucide-react';
import Card from '../common/Card';
import Badge from '../common/Badge';
import Button from '../common/Button';
import EmptyState from '../common/EmptyState';

const STATUS_OPTIONS = ['Not Started', 'In Progress', 'Completed'];

function getDifficultyTone(difficulty) {
  if (difficulty === 'Beginner') return 'success';
  if (difficulty === 'Advanced') return 'error';
  return 'warning';
}

function getStatusBadge(status) {
  if (status === 'Completed') return { tone: 'success', Icon: CheckCircle2 };
  if (status === 'In Progress') return { tone: 'pink', Icon: PlayCircle };
  return { tone: 'neutral', Icon: CircleDashed };
}

export default function RecommendedProjectsSection({
  projects = [],
  loading = false,
  generating = false,
  error = '',
  canGenerate = false,
  updatingId = null,
  onGenerate,
  onRetry,
  onStatusChange,
  onDelete,
}) {
  const [expandedIds, setExpandedIds] = useState({});

  const toggleExpand = (id) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const completedCount = projects.filter((p) => p.status === 'Completed').length;
  const inProgressCount = projects.filter((p) => p.status === 'In Progress').length;

  return (
    <section className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-brand-primary mb-1">
            <FolderGit2 className="w-3.5 h-3.5" />
            Portfolio Growth
          </div>
          <h3 className="text-lg font-extrabold text-brand-plum">Recommended Projects</h3>
          <p className="text-xs text-brand-muted mt-0.5">
            Hands-on projects tailored to your skill gaps and Active Resume — excluding projects you have already built.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap shrink-0">
          {projects.length > 0 && (
            <div className="flex items-center gap-1.5">
              {inProgressCount > 0 && (
                <Badge tone="pink">{inProgressCount} In Progress</Badge>
              )}
              {completedCount > 0 && (
                <Badge tone="success">{completedCount} Completed</Badge>
              )}
            </div>
          )}
          <Button
            size="sm"
            loading={generating}
            disabled={!canGenerate || generating}
            onClick={onGenerate}
          >
            <Sparkles className="w-3.5 h-3.5" />
            {generating
              ? 'Generating...'
              : projects.length > 0
                ? 'Generate More Projects'
                : 'Generate Recommended Projects'}
          </Button>
        </div>
      </div>

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#FDECEF] border border-[#F7CBD2] text-xs text-[#9C2F3D]">
          <div className="flex items-start gap-2 font-medium max-w-2xl">
            <AlertCircle className="w-4 h-4 text-brand-error shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          <Button variant="outline" size="sm" onClick={onRetry} disabled={!canGenerate || generating}>
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </Button>
        </div>
      )}

      {loading ? (
        <Card className="py-10 text-center text-xs text-brand-muted">
          <div className="w-6 h-6 rounded-full border-2 border-brand-soft border-t-brand-primary animate-spin mx-auto mb-2.5" />
          Loading saved project recommendations...
        </Card>
      ) : projects.length === 0 ? (
        <Card>
          <EmptyState
            icon={FolderGit2}
            title="No recommended projects generated yet"
            description={
              canGenerate
                ? 'Click "Generate Recommended Projects" to get personalized, milestone-by-milestone projects built around your Active Resume and missing skills.'
                : 'Upload an Active Resume in Resume Library and enter a target role to generate tailored project recommendations.'
            }
          />
        </Card>
      ) : (
        <div className="grid lg:grid-cols-2 gap-4">
          {projects.map((proj) => {
            const expanded = Boolean(expandedIds[proj.id]);
            const statusMeta = getStatusBadge(proj.status);
            const StatusIcon = statusMeta.Icon;

            return (
              <Card key={proj.id} className="flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  {/* Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge tone={getDifficultyTone(proj.difficulty)}>
                          {proj.difficulty || 'Intermediate'}
                        </Badge>
                        {proj.estimatedTime && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-muted">
                            <Clock className="w-3 h-3 text-brand-primary" />
                            {proj.estimatedTime}
                          </span>
                        )}
                        <Badge tone="neutral">
                          {proj.resumeTitle || 'Resume'} · v{proj.resumeVersion || 1}
                        </Badge>
                      </div>
                      <h4 className="text-[15px] font-bold text-brand-plum leading-snug">
                        {proj.title}
                      </h4>
                    </div>

                    <button
                      type="button"
                      aria-label={`Remove ${proj.title}`}
                      onClick={() => onDelete?.(proj.id)}
                      className="p-1.5 rounded-lg text-brand-muted hover:text-brand-error hover:bg-[#FDECEF] transition-colors shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Description */}
                  <p className="text-xs text-brand-text leading-relaxed">{proj.description}</p>

                  {/* Relevance */}
                  {proj.relevance && (
                    <div className="p-3 rounded-xl bg-brand-light/45 border border-brand-soft/60 text-xs text-brand-plum leading-relaxed">
                      <span className="font-bold text-brand-deep">Why this matters: </span>
                      {proj.relevance}
                    </div>
                  )}

                  {/* Skills Developed */}
                  {(proj.skillsDeveloped || []).length > 0 && (
                    <div>
                      <div className="text-[10.5px] font-bold uppercase tracking-wider text-brand-muted mb-1.5">
                        Skills You Will Build
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {proj.skillsDeveloped.map((skill) => (
                          <Badge key={skill} tone="pink">
                            {skill}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Tech Stack */}
                  {(proj.techStack || []).length > 0 && (
                    <div>
                      <div className="text-[10.5px] font-bold uppercase tracking-wider text-brand-muted mb-1.5 flex items-center gap-1">
                        <Layers className="w-3 h-3 text-brand-primary" />
                        Suggested Stack
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {proj.techStack.map((tech) => (
                          <span
                            key={tech}
                            className="px-2 py-0.5 rounded-md bg-brand-blush border border-brand-border text-[11px] font-medium text-brand-plum"
                          >
                            {tech}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Implementation Milestones */}
                  {(proj.milestones || []).length > 0 && (
                    <div className="border-t border-brand-border pt-2.5">
                      <button
                        type="button"
                        onClick={() => toggleExpand(proj.id)}
                        className="w-full flex items-center justify-between text-xs font-bold text-brand-deep hover:text-brand-primary transition-colors py-1"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <ListChecks className="w-3.5 h-3.5" />
                          Implementation Milestones ({proj.milestones.length} steps)
                        </span>
                        {expanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>

                      {expanded && (
                        <ol className="mt-2 space-y-1.5 pl-1">
                          {proj.milestones.map((step, i) => (
                            <li
                              key={i}
                              className="flex items-start gap-2 text-xs text-brand-text bg-brand-blush/50 border border-brand-border rounded-lg px-3 py-2 leading-relaxed"
                            >
                              <span className="w-4 h-4 rounded-full bg-brand-light text-brand-deep text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                                {i + 1}
                              </span>
                              <span>{step}</span>
                            </li>
                          ))}
                        </ol>
                      )}
                    </div>
                  )}
                </div>

                {/* Status Tracker Footer */}
                <div className="pt-3 border-t border-brand-border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <Badge tone={statusMeta.tone}>
                    <StatusIcon className="w-3 h-3" />
                    {proj.status}
                  </Badge>

                  <div className="flex items-center gap-1 p-0.5 rounded-lg bg-brand-blush border border-brand-border">
                    {STATUS_OPTIONS.map((opt) => {
                      const active = proj.status === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={updatingId === proj.id}
                          onClick={() => onStatusChange?.(proj.id, opt)}
                          className={`px-2.5 py-1 rounded-md text-[10.5px] font-semibold transition-all disabled:opacity-50 ${
                            active
                              ? 'bg-white text-brand-deep shadow-sm border border-brand-soft/60'
                              : 'text-brand-muted hover:text-brand-plum'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}
