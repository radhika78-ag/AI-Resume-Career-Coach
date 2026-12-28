import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, Circle, ArrowRight, Map } from 'lucide-react';
import Card from '../common/Card';
import Badge from '../common/Badge';
import Button from '../common/Button';
import EmptyState from '../common/EmptyState';

export default function RoadmapPreview({ phases = [], targetRole = '' }) {
  const preview = phases.slice(0, 5);

  return (
    <Card className="h-full flex flex-col justify-between gap-5">
      <div className="flex-1 flex flex-col">
        <div className="flex items-start justify-between gap-2 mb-4">
          <div>
            <h3 className="text-lg font-bold text-brand-plum">Career Roadmap</h3>
            <p className="text-xs text-brand-muted mt-0.5">
              {targetRole ? `Target role: ${targetRole}` : 'No target role set yet'}
            </p>
          </div>
          {targetRole && <Badge tone="pink">{targetRole}</Badge>}
        </div>

        {preview.length === 0 ? (
          <div className="flex-1 flex items-center">
            <div className="w-full">
              <EmptyState
                icon={Map}
                title="Your personalized roadmap will appear here."
                description="Set your target role and generate your roadmap to track learning milestones step by step."
              />
            </div>
          </div>
        ) : (
          <div className="relative space-y-3 pl-1">
            <div className="absolute left-[15px] top-3 bottom-3 w-px bg-brand-soft/80" />
            {preview.map((item) => {
              const isDone = item.status === 'completed';
              const isProgress = item.status === 'in-progress';
              return (
                <div
                  key={item.id}
                  className={`relative flex items-center justify-between gap-3 p-3 rounded-xl border transition-colors ${
                    isProgress
                      ? 'bg-brand-light/55 border-brand-soft'
                      : 'bg-brand-blush/40 border-brand-border/80'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative z-10 bg-white rounded-full shrink-0">
                      {isDone ? (
                        <CheckCircle2 className="w-5 h-5 text-brand-success" />
                      ) : isProgress ? (
                        <Clock className="w-5 h-5 text-brand-primary" />
                      ) : (
                        <Circle className="w-5 h-5 text-brand-soft" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-brand-plum truncate">{item.title}</div>
                      <div className="text-[11px] text-brand-muted">{item.duration}</div>
                    </div>
                  </div>
                  <Badge
                    tone={isDone ? 'success' : isProgress ? 'warning' : 'neutral'}
                    className="shrink-0"
                  >
                    {isDone ? 'Completed' : isProgress ? 'In Progress' : 'Upcoming'}
                  </Badge>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Link to="/career-roadmap">
        <Button variant="secondary" size="sm" className="w-full">
          Open Career Roadmap
          <ArrowRight className="w-3.5 h-3.5" />
        </Button>
      </Link>
    </Card>
  );
}
