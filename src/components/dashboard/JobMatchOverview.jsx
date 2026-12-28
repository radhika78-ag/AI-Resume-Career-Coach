import React from 'react';
import { Link } from 'react-router-dom';
import { Building2, MapPin, ArrowUpRight, Sparkles, Target } from 'lucide-react';
import Card from '../common/Card';
import Badge from '../common/Badge';
import ProgressBar from '../common/ProgressBar';
import Button from '../common/Button';
import EmptyState from '../common/EmptyState';

export default function JobMatchOverview({ jobs = [], onViewJob }) {
  return (
    <Card className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-lg font-bold text-brand-plum">Job Match Overview</h3>
          <p className="text-xs text-brand-muted mt-0.5">
            Compare your saved resume against target job descriptions
          </p>
        </div>
        <Link
          to="/job-matcher"
          className="inline-flex items-center gap-1 text-xs font-bold text-brand-deep hover:text-brand-primary transition-colors"
        >
          Open Job Matcher
          <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {jobs.length === 0 ? (
        <EmptyState
          icon={Target}
          title="No job matches yet"
          description="Once job description matching is run against your resume, your top matched roles will appear here."
        />
      ) : (
        <div className="grid md:grid-cols-3 gap-4">
          {jobs.map((job) => {
            const barColor = job.match >= 80 ? 'success' : job.match >= 75 ? 'gradient' : 'dusty';
            return (
              <div
                key={job.id}
                className="flex flex-col justify-between p-4 rounded-2xl bg-brand-blush/55 border border-brand-border hover:bg-white hover:border-brand-soft hover:shadow-card transition-all duration-200 gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="w-9 h-9 rounded-xl bg-white border border-brand-border flex items-center justify-center text-brand-primary shrink-0">
                      <Building2 className="w-4 h-4" />
                    </div>
                    <Badge tone={job.match >= 80 ? 'success' : 'pink'}>
                      {job.match}% match
                    </Badge>
                  </div>

                  <div>
                    <h4 className="text-sm font-bold text-brand-plum leading-snug">{job.role}</h4>
                    <div className="text-xs text-brand-muted mt-0.5 truncate">{job.company}</div>
                    <div className="flex items-center gap-1 text-[11px] text-brand-muted mt-1">
                      <MapPin className="w-3 h-3 shrink-0" />
                      <span className="truncate">{job.location}</span>
                    </div>
                  </div>

                  <ProgressBar value={job.match} color={barColor} height="h-1.5" />
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={() => onViewJob(job)}
                >
                  <Sparkles className="w-3.5 h-3.5 text-brand-primary" />
                  View Details
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
