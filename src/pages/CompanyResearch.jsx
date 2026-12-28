import React, { useState, useEffect } from 'react';
import {
  Building2,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  Search,
  ClipboardCheck,
  Briefcase,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { backendApi } from '../services/apiService';
import PageHeader from '../components/common/PageHeader';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import Badge from '../components/common/Badge';
import EmptyState from '../components/common/EmptyState';
import ActiveResumeBanner from '../components/common/ActiveResumeBanner';

export default function CompanyResearch() {
  const { user, activeLibraryResume, addToast } = useApp();

  const [overrideResumeId, setOverrideResumeId] = useState('');
  const [targetRole, setTargetRole] = useState(user.targetCareer || '');
  const [focusArea, setFocusArea] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [research, setResearch] = useState(null);
  const [usedResume, setUsedResume] = useState(null);

  useEffect(() => {
    if (!targetRole && user.targetCareer) setTargetRole(user.targetCareer);
  }, [user.targetCareer, targetRole]);

  const handleResearch = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await backendApi.runCompanyResearch({
        resumeId: overrideResumeId || undefined,
        targetRole: targetRole.trim(),
        focusArea: focusArea.trim(),
      });
      setResearch(res.research);
      setUsedResume(res.usedResume);
      addToast('Generated role alignment & research checklist from your resume!', 'success');
    } catch (err) {
      setError(err.message || 'Could not generate role alignment insights.');
      addToast(err.message || 'Research request failed.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const hasResume = Boolean(activeLibraryResume || overrideResumeId);

  return (
    <div className="space-y-6">
      <PageHeader
        label="Career Intelligence"
        title="Company & Role Alignment Research"
        description="Identifies realistic role families, skill alignment, and what to investigate before applying — based strictly on your Active Resume without inventing live vacancies."
      />

      <ActiveResumeBanner
        selectedResumeId={overrideResumeId}
        onChangeResumeId={setOverrideResumeId}
        featureLabel="Company Research"
      />

      <Card>
        <form onSubmit={handleResearch} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-brand-plum mb-1.5">
                Target Role Focus (optional)
              </label>
              <input
                type="text"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="e.g., Backend Engineer (leave blank to infer from CV)"
                className="w-full px-3.5 py-2.5 text-sm rounded-[11px] border border-brand-border bg-brand-blush/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-soft"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-brand-plum mb-1.5">
                Industry / Focus Area (optional)
              </label>
              <input
                type="text"
                value={focusArea}
                onChange={(e) => setFocusArea(e.target.value)}
                placeholder="e.g., FinTech, SaaS, Developer Tools"
                className="w-full px-3.5 py-2.5 text-sm rounded-[11px] border border-brand-border bg-brand-blush/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-soft"
              />
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2 px-4 py-3 rounded-xl bg-[#FDECEF] border border-[#F7CBD2] text-xs text-[#9C2F3D]">
              <AlertCircle className="w-4 h-4 text-brand-error shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11px] text-brand-muted">
              Note: We never fabricate live job openings, salaries, or hiring claims.
            </span>
            <Button type="submit" loading={loading} disabled={!hasResume || loading}>
              <Sparkles className="w-4 h-4" />
              {loading ? 'Analyzing Alignment...' : 'Analyze Role Alignment'}
            </Button>
          </div>
        </form>
      </Card>

      {!research ? (
        <Card>
          <EmptyState
            icon={Building2}
            title="Discover where your skills fit best"
            description="Run role alignment above to map your Active Resume to suitable role families, company types, interview prep topics, and a practical research checklist."
          />
        </Card>
      ) : (
        <div className="space-y-5">
          <Card highlighted className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-extrabold text-brand-plum">Role Alignment Summary</h2>
              {usedResume && (
                <Badge tone="pink">
                  {usedResume.title} · v{usedResume.version || 1}
                </Badge>
              )}
            </div>
            <p className="text-sm text-brand-text leading-relaxed">{research.summary}</p>
          </Card>

          <div className="grid md:grid-cols-2 gap-4">
            {(research.alignedRoles || []).map((role, idx) => (
              <Card key={idx} className="space-y-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-brand-light text-brand-primary flex items-center justify-center shrink-0">
                      <Briefcase className="w-4 h-4" />
                    </div>
                    <h3 className="text-sm font-bold text-brand-plum">{role.roleTitle}</h3>
                  </div>
                  <Badge tone={role.alignmentLevel?.toLowerCase().includes('strong') ? 'success' : 'pink'}>
                    {role.alignmentLevel}
                  </Badge>
                </div>

                {(role.matchedSkills || []).length > 0 && (
                  <div>
                    <div className="text-[11px] font-bold text-brand-muted uppercase tracking-wider mb-1.5">
                      Matched Skills from Resume
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {role.matchedSkills.map((s) => (
                        <Badge key={s} tone="success">{s}</Badge>
                      ))}
                    </div>
                  </div>
                )}

                {(role.skillsToCheck || []).length > 0 && (
                  <div>
                    <div className="text-[11px] font-bold text-brand-muted uppercase tracking-wider mb-1.5">
                      Common Expectations to Check
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {role.skillsToCheck.map((s) => (
                        <Badge key={s} tone="warning">{s}</Badge>
                      ))}
                    </div>
                  </div>
                )}

                {(role.companyTypes || []).length > 0 && (
                  <div className="text-xs text-brand-text">
                    <span className="font-bold text-brand-plum">Company Types: </span>
                    {role.companyTypes.join(', ')}
                  </div>
                )}

                {(role.prepTopics || []).length > 0 && (
                  <div className="pt-2 border-t border-brand-border">
                    <div className="text-[11px] font-bold text-brand-plum mb-1 flex items-center gap-1">
                      <Search className="w-3 h-3 text-brand-primary" /> Interview Prep Topics
                    </div>
                    <ul className="space-y-1 text-xs text-brand-muted list-disc pl-4">
                      {role.prepTopics.map((t, i) => <li key={i}>{t}</li>)}
                    </ul>
                  </div>
                )}
              </Card>
            ))}
          </div>

          {(research.researchChecklist || []).length > 0 && (
            <Card className="space-y-3">
              <h3 className="text-sm font-bold text-brand-plum flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4 text-brand-primary" />
                Pre-Application Company Research Checklist
              </h3>
              <ul className="grid sm:grid-cols-2 gap-2.5">
                {research.researchChecklist.map((item, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 text-xs text-brand-text p-3 rounded-xl bg-brand-blush/50 border border-brand-border"
                  >
                    <CheckCircle2 className="w-4 h-4 text-brand-primary shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
