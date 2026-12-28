import React from 'react';
import Card from '../common/Card';
import Badge from '../common/Badge';
import CircularProgress from '../common/CircularProgress';
import ProgressBar from '../common/ProgressBar';

export default function CareerReadinessCard({
  profileCompletion = 0,
  resumeCompletion = 0,
  skillsDevelopment = 0,
  projectCompletion = 0,
}) {
  const overall = Math.round(
    (profileCompletion + resumeCompletion + skillsDevelopment + projectCompletion) / 4
  );

  const badgeTone = overall >= 75 ? 'success' : overall >= 35 ? 'warning' : 'neutral';
  const badgeLabel =
    overall >= 75 ? 'On Track' : overall > 0 ? 'Getting Started' : 'Not Started';

  return (
    <Card className="h-full flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-brand-plum">Career Readiness</h3>
          <p className="text-xs text-brand-muted mt-0.5">
            Calculated directly from your saved profile, resumes, skills, and projects
          </p>
        </div>
        <Badge tone={badgeTone} dot>{badgeLabel}</Badge>
      </div>

      <div className="grid md:grid-cols-12 gap-6 items-center">
        <div className="md:col-span-4 flex flex-col items-center justify-center p-4 rounded-2xl bg-brand-blush/70 border border-brand-border">
          <CircularProgress
            value={overall}
            size={146}
            strokeWidth={12}
            color="gradient"
            label="Readiness"
            sublabel={overall === 0 ? 'Start adding data' : 'Current score'}
            idSuffix="dash-readiness"
          />
          <p className="text-[11px] font-semibold text-brand-deep mt-3 text-center">
            {overall === 0
              ? 'Complete your profile and add a resume to build momentum.'
              : 'Live progress from your saved account records.'}
          </p>
        </div>

        <div className="md:col-span-8 space-y-4">
          <ProgressBar
            label="Profile Completion"
            value={profileCompletion}
            color="success"
            height="h-2.5"
          />
          <ProgressBar
            label="Resume Completion"
            value={resumeCompletion}
            color="gradient"
            height="h-2.5"
          />
          <ProgressBar
            label="Skills Development"
            value={skillsDevelopment}
            color="dusty"
            height="h-2.5"
          />
          <ProgressBar
            label="Project Completion"
            value={projectCompletion}
            color="deep"
            height="h-2.5"
          />
        </div>
      </div>

      <div className="p-4 rounded-2xl bg-brand-blush/50 border border-dashed border-brand-soft text-xs text-brand-muted">
        Readiness history trends will appear automatically once you complete multiple resume analyses and roadmap updates over time.
      </div>
    </Card>
  );
}
