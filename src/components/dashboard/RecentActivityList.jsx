import React from 'react';
import { FileText, ScanSearch, Target, FolderKanban, Briefcase, CheckCircle2, Clock } from 'lucide-react';
import Card from '../common/Card';
import EmptyState from '../common/EmptyState';

const ICON_MAP = {
  resume: { icon: FileText, bg: 'bg-brand-light text-brand-primary' },
  analysis: { icon: ScanSearch, bg: 'bg-[#E7F6F2] text-brand-success' },
  match: { icon: Target, bg: 'bg-[#FDF4E6] text-brand-warning' },
  project: { icon: FolderKanban, bg: 'bg-brand-light text-brand-deep' },
  application: { icon: Briefcase, bg: 'bg-[#FDECEF] text-brand-error' },
  roadmap: { icon: CheckCircle2, bg: 'bg-[#E7F6F2] text-brand-success' },
};

function formatTime(value) {
  if (!value) return '';
  if (value === 'Just now') return value;
  const d = new Date(value.includes('T') ? value : value.replace(' ', 'T') + 'Z');
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function RecentActivityList({ activities = [] }) {
  return (
    <Card className="h-full flex flex-col gap-4">
      <div>
        <h3 className="text-lg font-bold text-brand-plum">Recent Activity</h3>
        <p className="text-xs text-brand-muted mt-0.5">Actual updates recorded in your account</p>
      </div>

      {activities.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="No recent activity yet"
          description="Your saved resumes, projects, and job application updates will appear here automatically."
        />
      ) : (
        <div className="space-y-3">
          {activities.slice(0, 6).map((act) => {
            const meta = ICON_MAP[act.type] || ICON_MAP.resume;
            const Icon = meta.icon;
            return (
              <div key={act.id} className="flex items-start gap-3">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${meta.bg}`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1 pt-0.5">
                  <p className="text-xs font-semibold text-brand-plum leading-snug">{act.title}</p>
                  <p className="text-[11px] text-brand-muted mt-0.5">{formatTime(act.timestamp)}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
