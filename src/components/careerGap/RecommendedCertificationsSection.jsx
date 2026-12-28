import React from 'react';
import {
  Award,
  GraduationCap,
  Sparkles,
  Clock,
  ExternalLink,
  AlertCircle,
  RefreshCw,
  Trash2,
  Building2,
} from 'lucide-react';
import Card from '../common/Card';
import Badge from '../common/Badge';
import Button from '../common/Button';
import EmptyState from '../common/EmptyState';

function getDifficultyTone(difficulty) {
  if (difficulty === 'Beginner') return 'success';
  if (difficulty === 'Advanced') return 'error';
  return 'warning';
}

export default function RecommendedCertificationsSection({
  certifications = [],
  loading = false,
  generating = false,
  error = '',
  canGenerate = false,
  onGenerate,
  onRetry,
  onDelete,
}) {
  const certCount = certifications.filter(
    (c) => c.credentialType === 'Professional Certification'
  ).length;
  const courseCount = certifications.filter((c) => c.credentialType === 'Online Course').length;

  return (
    <section className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-brand-primary mb-1">
            <Award className="w-3.5 h-3.5" />
            Verified Credentials
          </div>
          <h3 className="text-lg font-extrabold text-brand-plum">
            Recommended Certifications &amp; Courses
          </h3>
          <p className="text-xs text-brand-muted mt-0.5">
            Industry certifications and structured online courses clearly distinguished — without invented providers, prices, or links.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap shrink-0">
          {certifications.length > 0 && (
            <div className="flex items-center gap-1.5">
              {certCount > 0 && <Badge tone="primary">{certCount} Certification{certCount === 1 ? '' : 's'}</Badge>}
              {courseCount > 0 && <Badge tone="neutral">{courseCount} Course{courseCount === 1 ? '' : 's'}</Badge>}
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
              ? 'Finding Credentials...'
              : certifications.length > 0
                ? 'Generate More Credentials'
                : 'Generate Certifications'}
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
          Loading saved certification recommendations...
        </Card>
      ) : certifications.length === 0 ? (
        <Card>
          <EmptyState
            icon={Award}
            title="No certifications recommended yet"
            description={
              canGenerate
                ? 'Click "Generate Certifications" to get real professional certifications and online courses matched to your identified skill gaps.'
                : 'Upload an Active Resume in Resume Library and enter a target role to discover relevant credentials.'
            }
          />
        </Card>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {certifications.map((cert) => {
            const isProfessional = cert.credentialType === 'Professional Certification';
            const TypeIcon = isProfessional ? Award : GraduationCap;
            const hasSafeUrl =
              typeof cert.officialUrl === 'string' && cert.officialUrl.startsWith('https://');

            return (
              <Card key={cert.id} className="flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  {/* Top Badges */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Badge tone={isProfessional ? 'primary' : 'neutral'}>
                          <TypeIcon className="w-3 h-3" />
                          {isProfessional ? 'Professional Certification' : 'Online Course'}
                        </Badge>
                        <Badge tone={getDifficultyTone(cert.difficulty)}>
                          {cert.difficulty || 'Intermediate'}
                        </Badge>
                        <Badge tone="neutral">
                          {cert.resumeTitle || 'Resume'} · v{cert.resumeVersion || 1}
                        </Badge>
                      </div>
                      <h4 className="text-[15px] font-bold text-brand-plum leading-snug">
                        {cert.name}
                      </h4>
                      <div className="flex items-center gap-3 flex-wrap text-xs text-brand-muted">
                        <span className="inline-flex items-center gap-1 font-medium text-brand-deep">
                          <Building2 className="w-3.5 h-3.5 text-brand-primary" />
                          {cert.organization}
                        </span>
                        {cert.estimatedPrepTime && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3 text-brand-primary" />
                            {cert.estimatedPrepTime}
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      aria-label={`Remove ${cert.name}`}
                      onClick={() => onDelete?.(cert.id)}
                      className="p-1.5 rounded-lg text-brand-muted hover:text-brand-error hover:bg-[#FDECEF] transition-colors shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Relevance */}
                  {cert.relevance && (
                    <p className="text-xs text-brand-text leading-relaxed">{cert.relevance}</p>
                  )}

                  {/* Skills Covered */}
                  {(cert.skillsCovered || []).length > 0 && (
                    <div>
                      <div className="text-[10.5px] font-bold uppercase tracking-wider text-brand-muted mb-1.5">
                        Skills Covered
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {cert.skillsCovered.map((skill) => (
                          <Badge key={skill} tone="pink">
                            {skill}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Official Provider Link */}
                <div className="pt-3 border-t border-brand-border flex items-center justify-between gap-3">
                  {hasSafeUrl ? (
                    <a
                      href={cert.officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-deep hover:text-brand-primary transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Official Provider Website
                    </a>
                  ) : (
                    <span className="text-[11px] text-brand-muted italic">
                      Search directly on the provider&apos;s official website to verify enrollment details.
                    </span>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <p className="text-[11px] text-brand-muted">
        Verify exam availability, syllabus updates, and official pricing directly on the issuing organization&apos;s website.
      </p>
    </section>
  );
}
