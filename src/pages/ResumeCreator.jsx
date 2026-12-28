import React, { useState, useEffect, useCallback } from 'react';
import {
  Sparkles,
  Plus,
  Trash2,
  Download,
  Save,
  ChevronDown,
  ChevronUp,
  LayoutTemplate,
  AlertCircle,
  Check,
  X,
  Database,
  FilePlus2,
  FileText,
  RefreshCw,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { backendApi } from '../services/apiService';
import PageHeader from '../components/common/PageHeader';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import Badge from '../components/common/Badge';
import Modal from '../components/common/Modal';
import EmptyState from '../components/common/EmptyState';
import ResumePreview from '../components/resume/ResumePreview';

const TEMPLATES = [
  { id: 'modern', name: 'Modern Professional', desc: 'Pink accent sidebar' },
  { id: 'minimal', name: 'Minimal ATS-Friendly', desc: 'Clean single-column' },
  { id: 'executive', name: 'Executive Classic', desc: 'Deep plum header' },
];

const inputClass =
  'w-full px-3 py-2 text-xs sm:text-sm rounded-[10px] border border-brand-border bg-brand-blush/35 text-brand-text placeholder:text-brand-muted/75 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-soft focus:border-brand-primary transition-all';

function buildBlankResume(user) {
  return {
    id: `draft-${Date.now()}`,
    isUnsavedDraft: true,
    title: 'Untitled Resume',
    template: 'modern',
    isPrimary: false,
    updatedAt: 'Unsaved draft',
    personal: {
      fullName: user?.fullName || '',
      email: user?.email || '',
      phone: user?.phone || '',
      location: user?.location || '',
      title: user?.targetCareer || '',
      linkedin: user?.linkedin || '',
      github: user?.github || '',
    },
    summary: '',
    education: [],
    experience: [],
    internships: [],
    technicalSkills: Array.isArray(user?.skills) ? [...user.skills] : [],
    softSkills: [],
    projects: [],
    certifications: [],
    achievements: [],
    additionalInfo: '',
  };
}

function toApiPayload(resume) {
  return {
    title: (resume.title || '').trim() || 'Untitled Resume',
    template: resume.template || 'modern',
    isPrimary: Boolean(resume.isPrimary),
    data: {
      personal: resume.personal || {},
      summary: resume.summary || '',
      education: resume.education || [],
      experience: resume.experience || [],
      internships: resume.internships || [],
      technicalSkills: resume.technicalSkills || [],
      softSkills: resume.softSkills || [],
      projects: resume.projects || [],
      certifications: resume.certifications || [],
      achievements: resume.achievements || [],
      additionalInfo: resume.additionalInfo || '',
    },
  };
}

function formatUpdatedLabel(value) {
  if (!value) return 'Never';
  if (value === 'Just now' || value === 'Unsaved draft') return value;
  const d = new Date(value.includes('T') ? value : value.replace(' ', 'T') + 'Z');
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function SectionBlock({ title, sectionKey, openKey, setOpenKey, count, children }) {
  const isOpen = openKey === sectionKey;
  return (
    <div className="bg-white rounded-2xl border border-brand-border overflow-hidden shadow-soft">
      <button
        type="button"
        onClick={() => setOpenKey(isOpen ? '' : sectionKey)}
        className="w-full flex items-center justify-between px-4 py-3.5 text-left hover:bg-brand-blush/50 transition-colors"
      >
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold text-brand-plum">{title}</span>
          {typeof count === 'number' && <Badge tone="pink">{count}</Badge>}
        </div>
        {isOpen ? (
          <ChevronUp className="w-4 h-4 text-brand-primary" />
        ) : (
          <ChevronDown className="w-4 h-4 text-brand-muted" />
        )}
      </button>
      {isOpen && (
        <div className="px-4 pb-4 pt-2 border-t border-brand-border/70 space-y-3">{children}</div>
      )}
    </div>
  );
}

function AiDraftReview({ draft, onChange, onApply, onDiscard, label = 'Review & Edit AI Draft' }) {
  if (!draft) return null;
  return (
    <div className="p-3.5 rounded-xl bg-brand-light/55 border border-brand-soft space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-brand-deep">
          <Sparkles className="w-3.5 h-3.5 text-brand-primary" />
          {label}
          {draft.model && <span className="font-normal text-brand-muted">({draft.model})</span>}
        </div>
        <Badge tone="pink">Edit before applying</Badge>
      </div>
      <textarea
        rows={4}
        value={draft.text}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3 py-2 text-xs rounded-[10px] border border-brand-soft bg-white text-brand-text focus:outline-none focus:ring-2 focus:ring-brand-primary/30"
      />
      <p className="text-[10.5px] text-brand-muted">
        Verify every fact stays accurate before applying and clicking Save Resume.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={onApply}>
          <Check className="w-3.5 h-3.5" />
          Apply to Resume
        </Button>
        <Button variant="outline" size="sm" onClick={onDiscard}>
          <X className="w-3.5 h-3.5" />
          Discard
        </Button>
      </div>
    </div>
  );
}

export default function ResumeCreator() {
  const { user, addToast } = useApp();

  const [resumes, setResumes] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [loadingList, setLoadingList] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [syncError, setSyncError] = useState('');

  const [openKey, setOpenKey] = useState('personal');
  const [techInput, setTechInput] = useState('');
  const [softInput, setSoftInput] = useState('');
  const [achievementInput, setAchievementInput] = useState('');
  const [aiBusy, setAiBusy] = useState('');
  const [aiError, setAiError] = useState('');
  const [aiDrafts, setAiDrafts] = useState({});

  const loadResumes = useCallback(async () => {
    setLoadingList(true);
    setSyncError('');
    try {
      const res = await backendApi.listResumes();
      const items = Array.isArray(res?.resumes) ? res.resumes : [];
      setResumes(items);
      setActiveId((prev) =>
        prev && items.some((r) => String(r.id) === String(prev)) ? prev : items[0]?.id ?? null
      );
    } catch (err) {
      setSyncError(err.message || 'Failed to load your resumes from the server.');
      setResumes([]);
      setActiveId(null);
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    loadResumes();
  }, [loadResumes]);

  const activeResume = resumes.find((r) => String(r.id) === String(activeId)) || resumes[0] || null;

  const updateResume = (updater) => {
    if (!activeResume) return;
    setResumes((prev) =>
      prev.map((r) =>
        String(r.id) === String(activeResume.id)
          ? updater({
              ...r,
              isDirty: true,
              updatedAt: r.isUnsavedDraft ? 'Unsaved draft' : r.updatedAt,
            })
          : r
      )
    );
  };

  const updatePersonal = (field, value) => {
    updateResume((r) => ({ ...r, personal: { ...r.personal, [field]: value } }));
  };

  const addListItem = (field, item) => {
    updateResume((r) => ({ ...r, [field]: [...(r[field] || []), item] }));
  };

  const updateListItem = (field, id, key, value) => {
    updateResume((r) => ({
      ...r,
      [field]: (r[field] || []).map((item) => (item.id === id ? { ...item, [key]: value } : item)),
    }));
  };

  const removeListItem = (field, id) => {
    updateResume((r) => ({
      ...r,
      [field]: (r[field] || []).filter((item) => item.id !== id),
    }));
  };

  const handleCreateNew = () => {
    const blank = buildBlankResume(user);
    setAiDrafts({});
    setAiError('');
    setResumes((prev) => [blank, ...prev]);
    setActiveId(blank.id);
    setOpenKey('personal');
    addToast('Created a new draft. Add your details and click Save Resume.', 'info');
  };

  const handleSave = async () => {
    if (!activeResume) return;
    if (!activeResume.title?.trim()) {
      addToast('Please enter a resume title before saving.', 'error');
      return;
    }

    setSaving(true);
    setSyncError('');
    try {
      const payload = toApiPayload(activeResume);
      const isNew = activeResume.isUnsavedDraft || typeof activeResume.id !== 'number';
      const res = isNew
        ? await backendApi.createResume(payload)
        : await backendApi.updateResume(activeResume.id, payload);

      const saved = { ...res.resume, isDirty: false, isUnsavedDraft: false };
      setResumes((prev) => {
        const idx = prev.findIndex((r) => String(r.id) === String(activeResume.id));
        if (idx === -1) return [saved, ...prev];
        const copy = [...prev];
        copy[idx] = saved;
        return copy;
      });
      setActiveId(saved.id);
      addToast(isNew ? 'Resume saved to your account!' : 'Resume changes saved!', 'success');
    } catch (err) {
      setSyncError(err.message || 'Could not save resume to the server.');
      addToast(err.message || 'Failed to save resume.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!activeResume) return;
    if (activeResume.isUnsavedDraft || typeof activeResume.id !== 'number') {
      const remaining = resumes.filter((r) => String(r.id) !== String(activeResume.id));
      setResumes(remaining);
      setActiveId(remaining[0]?.id ?? null);
      setDeleteModalOpen(false);
      addToast('Discarded unsaved draft.', 'info');
      return;
    }

    setDeleting(true);
    setSyncError('');
    try {
      await backendApi.deleteResume(activeResume.id);
      const remaining = resumes.filter((r) => r.id !== activeResume.id);
      setResumes(remaining);
      setActiveId(remaining[0]?.id ?? null);
      addToast('Resume deleted.', 'info');
      setDeleteModalOpen(false);
    } catch (err) {
      setSyncError(err.message || 'Failed to delete resume.');
      addToast(err.message || 'Failed to delete resume.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleGenerateSummary = async () => {
    if (!activeResume) return;
    setAiBusy('summary');
    setAiError('');
    try {
      const res = await backendApi.generateAiSummary({
        fullName: activeResume.personal.fullName,
        targetRole: activeResume.personal.title,
        technicalSkills: activeResume.technicalSkills,
        softSkills: activeResume.softSkills,
        education: activeResume.education,
        experience: activeResume.experience,
        internships: activeResume.internships,
        projects: activeResume.projects,
        achievements: activeResume.achievements,
      });
      setAiDrafts((prev) => ({
        ...prev,
        summary: { text: res.summary, model: res.model },
      }));
      addToast('Gemini generated a summary draft for your review.', 'success');
    } catch (err) {
      setAiError(err.message || 'Failed to generate summary with Gemini.');
      addToast(err.message || 'Gemini request failed.', 'error');
    } finally {
      setAiBusy('');
    }
  };

  const handleGenerateProject = async (proj) => {
    const key = `projects-${proj.id}`;
    setAiBusy(key);
    setAiError('');
    try {
      const res = await backendApi.generateAiProjectDescription({
        name: proj.name,
        tech: proj.tech,
        link: proj.link,
        currentDescription: proj.description,
        targetRole: activeResume.personal.title,
      });
      const combined = [
        res.description,
        ...(Array.isArray(res.bullets) ? res.bullets.map((b) => `• ${b}`) : []),
      ]
        .filter(Boolean)
        .join('\n');
      setAiDrafts((prev) => ({ ...prev, [key]: { text: combined, model: res.model } }));
      addToast('Gemini polished your project draft.', 'success');
    } catch (err) {
      setAiError(err.message || 'Failed to polish project description.');
      addToast(err.message || 'Gemini request failed.', 'error');
    } finally {
      setAiBusy('');
    }
  };

  const handleGenerateExperience = async (field, item) => {
    const key = `${field}-${item.id}`;
    setAiBusy(key);
    setAiError('');
    try {
      const res = await backendApi.generateAiExperienceBullets({
        role: item.role,
        company: item.company,
        duration: item.duration,
        entryType: field,
        currentDescription: item.description,
        targetRole: activeResume.personal.title,
      });
      const formatted =
        Array.isArray(res.bullets) && res.bullets.length > 0
          ? res.bullets.map((b) => `• ${b}`).join('\n')
          : res.description;
      setAiDrafts((prev) => ({ ...prev, [key]: { text: formatted, model: res.model } }));
      addToast('Gemini generated bullet points for your review.', 'success');
    } catch (err) {
      setAiError(err.message || 'Failed to generate experience bullets.');
      addToast(err.message || 'Gemini request failed.', 'error');
    } finally {
      setAiBusy('');
    }
  };

  const clearDraft = (key) => {
    setAiDrafts((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handlePrintPdf = () => {
    addToast('Opening print-to-PDF layout for your selected template.', 'info');
    setTimeout(() => window.print(), 250);
  };

  const addChip = (field, value, clearFn) => {
    const clean = value.trim();
    if (!clean || !activeResume) return;
    if ((activeResume[field] || []).includes(clean)) return clearFn('');
    updateResume((r) => ({ ...r, [field]: [...(r[field] || []), clean] }));
    clearFn('');
  };

  const removeChip = (field, value) => {
    updateResume((r) => ({ ...r, [field]: (r[field] || []).filter((s) => s !== value) }));
  };

  return (
    <div className="space-y-5">
      <div className="no-print">
        <PageHeader
          label="Resume Studio"
          title="AI Resume Creator"
          description="Build your resume using your real details and Gemini-assisted polishing on the backend. Nothing is pre-filled with fake records."
          actions={
            <>
              {resumes.length > 0 && (
                <select
                  value={String(activeResume?.id || '')}
                  onChange={(e) => {
                    const rawVal = e.target.value;
                    const match = resumes.find((r) => String(r.id) === rawVal);
                    setAiDrafts({});
                    setAiError('');
                    setActiveId(match ? match.id : rawVal);
                  }}
                  aria-label="Select saved resume"
                  className="px-3 py-2 text-xs font-semibold rounded-[11px] border border-brand-border bg-white text-brand-plum focus:outline-none focus:ring-2 focus:ring-brand-soft max-w-[220px]"
                >
                  {resumes.map((r) => (
                    <option key={String(r.id)} value={String(r.id)}>
                      {r.title || 'Untitled Resume'}
                      {r.isUnsavedDraft ? ' (unsaved)' : ''}
                    </option>
                  ))}
                </select>
              )}
              <Button variant="outline" size="sm" onClick={handleCreateNew}>
                <FilePlus2 className="w-4 h-4" />
                New Resume
              </Button>
              {activeResume && (
                <>
                  <Button variant="outline" size="sm" onClick={handleSave} loading={saving}>
                    <Save className="w-4 h-4" />
                    Save Resume
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setDeleteModalOpen(true)}
                    aria-label="Delete current resume"
                    className="text-brand-error hover:bg-[#FDECEF] hover:border-[#F7CBD2]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                  <Button size="sm" onClick={handlePrintPdf}>
                    <Download className="w-4 h-4" />
                    Download PDF
                  </Button>
                </>
              )}
            </>
          }
        />

        {(syncError || aiError) && (
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3 px-4 py-3 rounded-2xl bg-[#FDECEF] border border-[#F7CBD2] text-xs text-[#9C2F3D]">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-brand-error" />
              <span className="font-medium leading-relaxed">{aiError || syncError}</span>
            </div>
            <div className="flex items-center gap-2">
              {syncError && (
                <button onClick={loadResumes} className="inline-flex items-center gap-1 font-bold underline">
                  <RefreshCw className="w-3 h-3" /> Retry
                </button>
              )}
              <button
                onClick={() => {
                  setAiError('');
                  setSyncError('');
                }}
                aria-label="Dismiss error"
                className="p-0.5 rounded hover:bg-white/60"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {loadingList ? (
        <Card className="py-12 text-center text-sm text-brand-muted">
          Loading your saved resumes...
        </Card>
      ) : !activeResume ? (
        <Card>
          <EmptyState
            icon={FileText}
            title="You haven't created a resume yet."
            description="Create your first resume to enter your education, skills, projects, and polish content with Gemini AI."
            actionLabel="Create Your First Resume"
            onAction={handleCreateNew}
          />
        </Card>
      ) : (
        <>
          <div className="no-print space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-[#E7F6F2]/70 border border-[#B8E6DB] text-xs text-[#177E66]">
              <div className="flex items-center gap-2 font-medium">
                <Database className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {resumes.length} resume{resumes.length === 1 ? '' : 's'} in your account · Gemini AI connected via backend
                </span>
              </div>
              {activeResume.isDirty && <Badge tone="warning">Unsaved edits</Badge>}
            </div>

            <Card padding="p-3.5" className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pb-3 border-b border-brand-border/70">
                <label className="text-xs font-bold text-brand-plum shrink-0">Resume Title:</label>
                <input
                  value={activeResume.title}
                  onChange={(e) => updateResume((r) => ({ ...r, title: e.target.value }))}
                  placeholder="e.g., Software Engineer — Campus Placement"
                  className="flex-1 max-w-md px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-[10px] border border-brand-border bg-brand-blush/35 text-brand-plum focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-soft"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-bold text-brand-plum">
                  <LayoutTemplate className="w-4 h-4 text-brand-primary" />
                  <span>Select Resume Template:</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {TEMPLATES.map((tpl) => {
                    const selected = activeResume.template === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        onClick={() => updateResume((r) => ({ ...r, template: tpl.id }))}
                        className={`px-3 py-1.5 rounded-xl text-left border transition-all ${
                          selected
                            ? 'bg-brand-light border-brand-primary text-brand-deep shadow-sm'
                            : 'bg-white border-brand-border text-brand-text hover:bg-brand-blush'
                        }`}
                      >
                        <div className="text-xs font-bold leading-none">{tpl.name}</div>
                        <div className="text-[10px] text-brand-muted mt-0.5">{tpl.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </Card>
          </div>

          <div className="grid xl:grid-cols-12 gap-6 items-start">
            <div className="xl:col-span-5 space-y-3 no-print">
              <SectionBlock title="1. Personal Information" sectionKey="personal" openKey={openKey} setOpenKey={setOpenKey}>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-brand-muted mb-1 block">Full Name</label>
                    <input className={inputClass} value={activeResume.personal.fullName} onChange={(e) => updatePersonal('fullName', e.target.value)} />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-brand-muted mb-1 block">Target Role / Headline</label>
                    <input className={inputClass} value={activeResume.personal.title} onChange={(e) => updatePersonal('title', e.target.value)} />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-brand-muted mb-1 block">Email</label>
                    <input className={inputClass} value={activeResume.personal.email} onChange={(e) => updatePersonal('email', e.target.value)} />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-brand-muted mb-1 block">Phone</label>
                    <input className={inputClass} value={activeResume.personal.phone} onChange={(e) => updatePersonal('phone', e.target.value)} />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-brand-muted mb-1 block">Location</label>
                    <input className={inputClass} value={activeResume.personal.location} onChange={(e) => updatePersonal('location', e.target.value)} />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-brand-muted mb-1 block">LinkedIn</label>
                    <input className={inputClass} value={activeResume.personal.linkedin} onChange={(e) => updatePersonal('linkedin', e.target.value)} />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-[11px] font-semibold text-brand-muted mb-1 block">GitHub</label>
                    <input className={inputClass} value={activeResume.personal.github} onChange={(e) => updatePersonal('github', e.target.value)} />
                  </div>
                </div>
              </SectionBlock>

              <SectionBlock title="2. Professional Summary" sectionKey="summary" openKey={openKey} setOpenKey={setOpenKey}>
                <textarea
                  rows={4}
                  className={inputClass}
                  value={activeResume.summary}
                  onChange={(e) => updateResume((r) => ({ ...r, summary: e.target.value }))}
                  placeholder="Write a concise 2–3 sentence summary of your goals and real strengths..."
                />
                <Button variant="secondary" size="sm" loading={aiBusy === 'summary'} onClick={handleGenerateSummary}>
                  <Sparkles className="w-3.5 h-3.5" />
                  Generate Summary with Gemini
                </Button>
                <AiDraftReview
                  draft={aiDrafts.summary}
                  label="Generated Summary Draft"
                  onChange={(text) => setAiDrafts((p) => ({ ...p, summary: { ...p.summary, text } }))}
                  onApply={() => {
                    updateResume((r) => ({ ...r, summary: aiDrafts.summary.text.trim() }));
                    clearDraft('summary');
                    addToast('Summary applied. Click Save Resume to store changes.', 'success');
                  }}
                  onDiscard={() => clearDraft('summary')}
                />
              </SectionBlock>

              <SectionBlock title="3. Education" sectionKey="education" openKey={openKey} setOpenKey={setOpenKey} count={activeResume.education.length}>
                {activeResume.education.map((edu) => (
                  <div key={edu.id} className="p-3 rounded-xl bg-brand-blush/60 border border-brand-border space-y-2">
                    <div className="grid sm:grid-cols-2 gap-2">
                      <input className={inputClass} placeholder="Institution" value={edu.institution} onChange={(e) => updateListItem('education', edu.id, 'institution', e.target.value)} />
                      <input className={inputClass} placeholder="Degree" value={edu.degree} onChange={(e) => updateListItem('education', edu.id, 'degree', e.target.value)} />
                      <input className={inputClass} placeholder="Year" value={edu.year} onChange={(e) => updateListItem('education', edu.id, 'year', e.target.value)} />
                      <input className={inputClass} placeholder="CGPA / Percentage" value={edu.score} onChange={(e) => updateListItem('education', edu.id, 'score', e.target.value)} />
                    </div>
                    <button onClick={() => removeListItem('education', edu.id)} className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-error hover:underline">
                      <Trash2 className="w-3 h-3" /> Remove
                    </button>
                  </div>
                ))}
                <Button variant="outline" size="sm" onClick={() => addListItem('education', { id: `edu-${Date.now()}`, institution: '', degree: '', year: '', score: '' })}>
                  <Plus className="w-3.5 h-3.5" /> Add Education
                </Button>
              </SectionBlock>

              <SectionBlock title="4. Work Experience" sectionKey="experience" openKey={openKey} setOpenKey={setOpenKey} count={activeResume.experience.length}>
                {activeResume.experience.map((exp) => {
                  const draftKey = `experience-${exp.id}`;
                  return (
                    <div key={exp.id} className="p-3 rounded-xl bg-brand-blush/60 border border-brand-border space-y-2">
                      <div className="grid sm:grid-cols-2 gap-2">
                        <input className={inputClass} placeholder="Role" value={exp.role} onChange={(e) => updateListItem('experience', exp.id, 'role', e.target.value)} />
                        <input className={inputClass} placeholder="Company" value={exp.company} onChange={(e) => updateListItem('experience', exp.id, 'company', e.target.value)} />
                        <input className={`${inputClass} sm:col-span-2`} placeholder="Duration" value={exp.duration} onChange={(e) => updateListItem('experience', exp.id, 'duration', e.target.value)} />
                      </div>
                      <textarea rows={3} className={inputClass} placeholder="Describe what you actually worked on..." value={exp.description} onChange={(e) => updateListItem('experience', exp.id, 'description', e.target.value)} />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Button variant="secondary" size="sm" loading={aiBusy === draftKey} onClick={() => handleGenerateExperience('experience', exp)}>
                          <Sparkles className="w-3 h-3" /> Polish Bullets with Gemini
                        </Button>
                        <button onClick={() => removeListItem('experience', exp.id)} className="text-[11px] font-semibold text-brand-error inline-flex items-center gap-1">
                          <Trash2 className="w-3 h-3" /> Remove
                        </button>
                      </div>
                      <AiDraftReview
                        draft={aiDrafts[draftKey]}
                        label="Generated Experience Bullets"
                        onChange={(text) => setAiDrafts((p) => ({ ...p, [draftKey]: { ...p[draftKey], text } }))}
                        onApply={() => {
                          updateListItem('experience', exp.id, 'description', aiDrafts[draftKey].text.trim());
                          clearDraft(draftKey);
                        }}
                        onDiscard={() => clearDraft(draftKey)}
                      />
                    </div>
                  );
                })}
                <Button variant="outline" size="sm" onClick={() => addListItem('experience', { id: `exp-${Date.now()}`, role: '', company: '', duration: '', description: '' })}>
                  <Plus className="w-3.5 h-3.5" /> Add Work Experience
                </Button>
              </SectionBlock>

              <SectionBlock title="5. Internships" sectionKey="internships" openKey={openKey} setOpenKey={setOpenKey} count={activeResume.internships.length}>
                {activeResume.internships.map((item) => {
                  const draftKey = `internships-${item.id}`;
                  return (
                    <div key={item.id} className="p-3 rounded-xl bg-brand-blush/60 border border-brand-border space-y-2">
                      <div className="grid sm:grid-cols-2 gap-2">
                        <input className={inputClass} placeholder="Role" value={item.role} onChange={(e) => updateListItem('internships', item.id, 'role', e.target.value)} />
                        <input className={inputClass} placeholder="Company" value={item.company} onChange={(e) => updateListItem('internships', item.id, 'company', e.target.value)} />
                        <input className={`${inputClass} sm:col-span-2`} placeholder="Duration" value={item.duration} onChange={(e) => updateListItem('internships', item.id, 'duration', e.target.value)} />
                      </div>
                      <textarea rows={3} className={inputClass} placeholder="Key contributions..." value={item.description} onChange={(e) => updateListItem('internships', item.id, 'description', e.target.value)} />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Button variant="secondary" size="sm" loading={aiBusy === draftKey} onClick={() => handleGenerateExperience('internships', item)}>
                          <Sparkles className="w-3 h-3" /> Polish Bullets with Gemini
                        </Button>
                        <button onClick={() => removeListItem('internships', item.id)} className="text-[11px] font-semibold text-brand-error inline-flex items-center gap-1">
                          <Trash2 className="w-3 h-3" /> Remove
                        </button>
                      </div>
                      <AiDraftReview
                        draft={aiDrafts[draftKey]}
                        label="Generated Internship Bullets"
                        onChange={(text) => setAiDrafts((p) => ({ ...p, [draftKey]: { ...p[draftKey], text } }))}
                        onApply={() => {
                          updateListItem('internships', item.id, 'description', aiDrafts[draftKey].text.trim());
                          clearDraft(draftKey);
                        }}
                        onDiscard={() => clearDraft(draftKey)}
                      />
                    </div>
                  );
                })}
                <Button variant="outline" size="sm" onClick={() => addListItem('internships', { id: `int-${Date.now()}`, role: '', company: '', duration: '', description: '' })}>
                  <Plus className="w-3.5 h-3.5" /> Add Internship
                </Button>
              </SectionBlock>

              <SectionBlock title="6. Technical Skills" sectionKey="techSkills" openKey={openKey} setOpenKey={setOpenKey} count={activeResume.technicalSkills.length}>
                <div className="flex gap-2">
                  <input
                    className={inputClass}
                    value={techInput}
                    onChange={(e) => setTechInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addChip('technicalSkills', techInput, setTechInput);
                      }
                    }}
                    placeholder="Type a skill & click Add"
                  />
                  <Button size="sm" onClick={() => addChip('technicalSkills', techInput, setTechInput)}>Add</Button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {activeResume.technicalSkills.map((s) => (
                    <span key={s} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-brand-light text-brand-deep text-xs font-semibold">
                      {s}
                      <button onClick={() => removeChip('technicalSkills', s)} className="hover:text-brand-error">×</button>
                    </span>
                  ))}
                </div>
              </SectionBlock>

              <SectionBlock title="7. Soft Skills" sectionKey="softSkills" openKey={openKey} setOpenKey={setOpenKey} count={activeResume.softSkills.length}>
                <div className="flex gap-2">
                  <input
                    className={inputClass}
                    value={softInput}
                    onChange={(e) => setSoftInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addChip('softSkills', softInput, setSoftInput);
                      }
                    }}
                    placeholder="Add a soft skill"
                  />
                  <Button size="sm" onClick={() => addChip('softSkills', softInput, setSoftInput)}>Add</Button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {activeResume.softSkills.map((s) => (
                    <span key={s} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F7F1F4] text-brand-plum text-xs font-semibold">
                      {s}
                      <button onClick={() => removeChip('softSkills', s)} className="hover:text-brand-error">×</button>
                    </span>
                  ))}
                </div>
              </SectionBlock>

              <SectionBlock title="8. Projects" sectionKey="projects" openKey={openKey} setOpenKey={setOpenKey} count={activeResume.projects.length}>
                {activeResume.projects.map((p) => {
                  const draftKey = `projects-${p.id}`;
                  return (
                    <div key={p.id} className="p-3 rounded-xl bg-brand-blush/60 border border-brand-border space-y-2">
                      <input className={inputClass} placeholder="Project Title" value={p.name} onChange={(e) => updateListItem('projects', p.id, 'name', e.target.value)} />
                      <div className="grid sm:grid-cols-2 gap-2">
                        <input className={inputClass} placeholder="Tech Stack" value={p.tech} onChange={(e) => updateListItem('projects', p.id, 'tech', e.target.value)} />
                        <input className={inputClass} placeholder="GitHub / Live Link" value={p.link} onChange={(e) => updateListItem('projects', p.id, 'link', e.target.value)} />
                      </div>
                      <textarea rows={3} className={inputClass} placeholder="What did you build and learn?" value={p.description} onChange={(e) => updateListItem('projects', p.id, 'description', e.target.value)} />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Button variant="secondary" size="sm" loading={aiBusy === draftKey} onClick={() => handleGenerateProject(p)}>
                          <Sparkles className="w-3 h-3" /> Polish Project with Gemini
                        </Button>
                        <button onClick={() => removeListItem('projects', p.id)} className="text-[11px] font-semibold text-brand-error inline-flex items-center gap-1">
                          <Trash2 className="w-3 h-3" /> Remove
                        </button>
                      </div>
                      <AiDraftReview
                        draft={aiDrafts[draftKey]}
                        label="Generated Project Description"
                        onChange={(text) => setAiDrafts((prev) => ({ ...prev, [draftKey]: { ...prev[draftKey], text } }))}
                        onApply={() => {
                          updateListItem('projects', p.id, 'description', aiDrafts[draftKey].text.trim());
                          clearDraft(draftKey);
                        }}
                        onDiscard={() => clearDraft(draftKey)}
                      />
                    </div>
                  );
                })}
                <Button variant="outline" size="sm" onClick={() => addListItem('projects', { id: `proj-${Date.now()}`, name: '', tech: '', link: '', description: '' })}>
                  <Plus className="w-3.5 h-3.5" /> Add Project
                </Button>
              </SectionBlock>

              <SectionBlock title="9. Certifications" sectionKey="certifications" openKey={openKey} setOpenKey={setOpenKey} count={activeResume.certifications.length}>
                {activeResume.certifications.map((c) => (
                  <div key={c.id} className="p-3 rounded-xl bg-brand-blush/60 border border-brand-border space-y-2">
                    <input className={inputClass} placeholder="Certificate Name" value={c.name} onChange={(e) => updateListItem('certifications', c.id, 'name', e.target.value)} />
                    <div className="grid sm:grid-cols-2 gap-2">
                      <input className={inputClass} placeholder="Issuer" value={c.issuer} onChange={(e) => updateListItem('certifications', c.id, 'issuer', e.target.value)} />
                      <input className={inputClass} placeholder="Year" value={c.year} onChange={(e) => updateListItem('certifications', c.id, 'year', e.target.value)} />
                    </div>
                    <button onClick={() => removeListItem('certifications', c.id)} className="text-[11px] font-semibold text-brand-error inline-flex items-center gap-1">
                      <Trash2 className="w-3 h-3" /> Remove
                    </button>
                  </div>
                ))}
                <Button variant="outline" size="sm" onClick={() => addListItem('certifications', { id: `cert-${Date.now()}`, name: '', issuer: '', year: '' })}>
                  <Plus className="w-3.5 h-3.5" /> Add Certification
                </Button>
              </SectionBlock>

              <SectionBlock title="10. Achievements" sectionKey="achievements" openKey={openKey} setOpenKey={setOpenKey} count={activeResume.achievements.length}>
                <div className="flex gap-2">
                  <input className={inputClass} value={achievementInput} onChange={(e) => setAchievementInput(e.target.value)} placeholder="Add a verified achievement..." />
                  <Button
                    size="sm"
                    onClick={() => {
                      if (!achievementInput.trim()) return;
                      updateResume((r) => ({ ...r, achievements: [...r.achievements, achievementInput.trim()] }));
                      setAchievementInput('');
                    }}
                  >
                    Add
                  </Button>
                </div>
                <ul className="space-y-1.5">
                  {activeResume.achievements.map((a, idx) => (
                    <li key={idx} className="flex items-start justify-between gap-2 text-xs p-2 rounded-lg bg-brand-blush/60">
                      <span>{a}</span>
                      <button onClick={() => updateResume((r) => ({ ...r, achievements: r.achievements.filter((_, i) => i !== idx) }))} className="text-brand-error font-bold">×</button>
                    </li>
                  ))}
                </ul>
              </SectionBlock>

              <SectionBlock title="11. Additional Information" sectionKey="additional" openKey={openKey} setOpenKey={setOpenKey}>
                <textarea rows={2} className={inputClass} value={activeResume.additionalInfo} onChange={(e) => updateResume((r) => ({ ...r, additionalInfo: e.target.value }))} placeholder="Languages spoken, availability, volunteer work..." />
              </SectionBlock>
            </div>

            <div className="xl:col-span-7 xl:sticky xl:top-20">
              <div className="flex items-center justify-between mb-2.5 px-1 no-print">
                <span className="text-xs font-bold uppercase tracking-wider text-brand-muted">
                  Live Preview · {TEMPLATES.find((t) => t.id === activeResume.template)?.name}
                </span>
                <Badge tone="neutral">Last saved: {formatUpdatedLabel(activeResume.updatedAt)}</Badge>
              </div>
              <ResumePreview resume={activeResume} />
            </div>
          </div>
        </>
      )}

      <Modal
        open={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        title="Delete Resume"
        subtitle={activeResume?.title}
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setDeleteModalOpen(false)}>Cancel</Button>
            <Button variant="danger" size="sm" loading={deleting} onClick={handleConfirmDelete}>
              <Trash2 className="w-4 h-4" />
              Delete Resume
            </Button>
          </>
        }
      >
        <p className="text-sm text-brand-muted leading-relaxed">
          {activeResume?.isUnsavedDraft
            ? 'This will discard your unsaved draft.'
            : 'This will permanently delete this resume from your account.'}
        </p>
      </Modal>
    </div>
  );
}
