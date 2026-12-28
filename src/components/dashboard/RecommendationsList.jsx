import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, ArrowRight } from 'lucide-react';
import Card from '../common/Card';
import Badge from '../common/Badge';
import Button from '../common/Button';
import EmptyState from '../common/EmptyState';

const priorityTone = {
  High: 'error',
  Medium: 'warning',
  Low: 'neutral',
};

export default function RecommendationsList({ recommendations = [] }) {
  const navigate = useNavigate();

  return (
    <Card className="space-y-4 h-full">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-brand-primary mb-1">
            <Sparkles className="w-3.5 h-3.5" />
            AI Recommendations
          </div>
          <h3 className="text-lg font-bold text-brand-plum">Your Next Career Moves</h3>
        </div>
      </div>

      {recommendations.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="No recommendations yet"
          description="Create a resume and complete your profile to receive personalized next steps once AI analysis is active."
          actionLabel="Create Your Resume"
          onAction={() => navigate('/resume-creator')}
        />
      ) : (
        <div className="grid sm:grid-cols-2 gap-3.5">
          {recommendations.map((rec) => (
            <div
              key={rec.id}
              className="flex flex-col justify-between gap-3 p-4 rounded-2xl border border-brand-border bg-brand-blush/45 hover:bg-white hover:border-brand-soft hover:shadow-soft transition-all"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Badge tone={priorityTone[rec.priority] || 'pink'}>{rec.priority} Priority</Badge>
                  <span className="text-[11px] font-medium text-brand-muted">{rec.tag}</span>
                </div>
                <h4 className="text-sm font-bold text-brand-plum leading-snug">{rec.title}</h4>
                <p className="text-xs text-brand-muted leading-relaxed">{rec.explanation}</p>
              </div>

              <Button
                variant="outline"
                size="sm"
                className="w-fit"
                onClick={() => navigate(rec.route)}
              >
                {rec.actionLabel}
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
