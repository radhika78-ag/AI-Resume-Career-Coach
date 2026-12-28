import React, { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Edit3,
  Trash2,
  Github,
  ExternalLink,
  Sparkles,
  Copy,
  Eye,
  FolderKanban,
  Upload,
  Globe,
  Mail,
  GraduationCap,
  AlertCircle,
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
import ActiveResumeBanner from '../components/common/ActiveResumeBanner';

const EMPTY_FORM = {
  id: '',
  title: '',
  category: 'Backend',
  description: '',
  technologies: '',
  githubUrl: '',
  liveUrl: '',
  image: '',
};

const inputClass =
  'w-full px-3 py-2 text-sm rounded-[11px] border border-brand-border bg-brand-blush/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-soft';

export default function PortfolioBuilder() {
  const { user, activeLibraryResume, addToast } = useApp();

  const [overrideResumeId, setOverrideResumeId] = useState('');
  const [resumeContext, setResumeContext] = useState(null);
  const [extractingContext, setExtractingContext] = useState(false);

  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [tab, setTab] = useState('projects');
  const [template, setTemplate] = useState('rose');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [aiLoading, setAiLoading] = useState(false);
  const [portfolioBio, setPortfolioBio] = useState(user.bio || '');

  useEffect(() => {
    setPortfolioBio(user.bio || '');
  }, [user.bio]);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await backendApi.listProjects();
      setProjects(Array.isArray(res?.projects) ? res.projects : []);
    } catch (err) {
      setError(err.message || 'Failed to load your projects from the server.');
      setProjects([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const handleExtractFromResume = async () => {
    setExtractingContext(true);
    try {
      const res = await backendApi.extractPortfolioContext({
        resumeId: overrideResumeId || undefined,
      });
      setResumeContext(res.context || null);
      addToast('Extracted actual skills and projects from your resume!', 'success');
    } catch (err) {
      addToast(err.message || 'Could not extract resume context.', 'error');
    } finally {
      setExtractingContext(false);
    }
  };

  const handleImportResumeProject = async (rp) => {
    try {
      const res = await backendApi.createProject({
        title: rp.title,
        category: rp.category || 'Backend',
        description: rp.description || '',
        technologies: Array.isArray(rp.technologies) ? rp.technologies : [],
        githubUrl: '',
        liveUrl: '',
        image: '',
      });
      if (res?.project) {
        setProjects((prev) => [res.project, ...prev]);
        addToast(`Imported "${res.project.title}" into your portfolio!`, 'success');
      }
    } catch (err) {
      addToast(err.message || 'Failed to import project.', 'error');
    }
  };

  const openAdd = () => {
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (proj) => {
    setForm({
      ...proj,
      technologies: (proj.technologies || []).join(', '),
    });
    setModalOpen(true);
  };

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 500000) {
      addToast('Please choose an image smaller than 500 KB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setForm((p) => ({ ...p, image: String(reader.result || '') }));
    reader.readAsDataURL(file);
  };

  const handleImprove = async () => {
    setAiLoading(true);
    try {
      const res = await backendApi.generateAiProjectDescription({
        name: form.title,
        tech: form.technologies,
        link: form.githubUrl || form.liveUrl,
        currentDescription: form.description,
        targetRole: user.targetCareer,
      });
      const combined = [
        res.description,
        ...(Array.isArray(res.bullets) ? res.bullets.map((b) => `• ${b}`) : []),
      ]
        .filter(Boolean)
        .join('\n');
      setForm((p) => ({ ...p, description: combined }));
      addToast('Description polished with Gemini AI. Review before saving.', 'success');
    } catch (err) {
      addToast(err.message || 'Failed to polish description with Gemini.', 'error');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      addToast('Please provide a project title.', 'error');
      return;
    }
    const payload = {
      title: form.title.trim(),
      category: form.category,
      description: form.description.trim(),
      technologies: form.technologies
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      githubUrl: form.githubUrl.trim(),
      liveUrl: form.liveUrl.trim(),
      image: form.image,
    };

    setSaving(true);
    try {
      if (form.id) {
        const res = await backendApi.updateProject(form.id, payload);
        setProjects((prev) => prev.map((p) => (p.id === form.id ? res.project : p)));
        addToast(`Updated "${res.project.title}"`, 'success');
      } else {
        const res = await backendApi.createProject(payload);
        setProjects((prev) => [res.project, ...prev]);
        addToast(`Added "${res.project.title}" to your portfolio!`, 'success');
      }
      setModalOpen(false);
    } catch (err) {
      addToast(err.message || 'Failed to save project.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (proj) => {
    try {
      await backendApi.deleteProject(proj.id);
      setProjects((prev) => prev.filter((p) => p.id !== proj.id));
      addToast(`Deleted "${proj.title}".`, 'info');
    } catch (err) {
      addToast(err.message || 'Failed to delete project.', 'error');
    }
  };

  const copyShareUrl = () => {
    if (!user.portfolioUrl) {
      addToast('Add your portfolio URL in My Profile first.', 'info');
      return;
    }
    navigator.clipboard?.writeText(user.portfolioUrl).catch(() => {});
    addToast('Copied portfolio URL.', 'success');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        label="Career Development"
        title="Showcase Your Work. Build Your Professional Identity."
        description="Manage your real academic and personal projects and preview them inside clean developer portfolio layouts."
        actions={
          <Button size="sm" onClick={openAdd}>
            <Plus className="w-4 h-4" />
            Add Project
          </Button>
        }
      />

      <ActiveResumeBanner
        selectedResumeId={overrideResumeId}
        onChangeResumeId={setOverrideResumeId}
        featureLabel="Portfolio Builder"
      />

      {/* Active Resume Context Extractor */}
      <Card highlighted className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-brand-plum">Context from Active Resume</h3>
            <p className="text-xs text-brand-muted mt-0.5">
              Pull your real skills and projects from your Active Resume, then import any project you want to showcase.
            </p>
          </div>
          <Button
            size="sm"
            variant="secondary"
            loading={extractingContext}
            disabled={!(activeLibraryResume || overrideResumeId) || extractingContext}
            onClick={handleExtractFromResume}
          >
            <Sparkles className="w-3.5 h-3.5" />
            {extractingContext ? 'Extracting...' : 'Load Resume Context'}
          </Button>
        </div>

        {resumeContext && (
          <div className="space-y-3 pt-2 border-t border-brand-soft/60">
            {resumeContext.headline && (
              <p className="text-xs font-semibold text-brand-deep">{resumeContext.headline}</p>
            )}
            {(resumeContext.skills || []).length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {resumeContext.skills.map((s) => (
                  <Badge key={s} tone="pink">{s}</Badge>
                ))}
              </div>
            )}
            {(resumeContext.projects || []).length > 0 && (
              <div className="grid md:grid-cols-2 gap-3 pt-1">
                {resumeContext.projects.map((rp, i) => (
                  <div
                    key={i}
                    className="p-3.5 rounded-xl bg-white border border-brand-border flex flex-col justify-between gap-2.5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-brand-plum">{rp.title}</span>
                        <Badge tone="neutral">{rp.category}</Badge>
                      </div>
                      <p className="text-[11px] text-brand-muted mt-1 leading-relaxed">{rp.description}</p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleImportResumeProject(rp)}
                      className="w-fit"
                    >
                      <Plus className="w-3 h-3" /> Import to Portfolio
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Card>

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#FDECEF] border border-[#F7CBD2] text-xs text-[#9C2F3D]">
          <div className="flex items-center gap-2 font-medium">
            <AlertCircle className="w-4 h-4 text-brand-error shrink-0" />
            <span>{error}</span>
          </div>
          <Button variant="outline" size="sm" onClick={loadProjects}>
            <RefreshCw className="w-3.5 h-3.5" /> Retry
          </Button>
        </div>
      )}

      <div className="flex flex-wrap gap-2 p-1 rounded-2xl bg-white border border-brand-border w-fit shadow-soft">
        <button
          onClick={() => setTab('projects')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            tab === 'projects' ? 'bg-pink-gradient text-white shadow-sm' : 'text-brand-muted hover:text-brand-plum'
          }`}
        >
          <FolderKanban className="w-4 h-4" />
          Project Manager ({projects.length})
        </button>
        <button
          onClick={() => setTab('portfolio')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            tab === 'portfolio' ? 'bg-pink-gradient text-white shadow-sm' : 'text-brand-muted hover:text-brand-plum'
          }`}
        >
          <Eye className="w-4 h-4" />
          Portfolio Builder &amp; Preview
        </button>
      </div>

      {tab === 'projects' ? (
        loading ? (
          <Card className="py-12 text-center text-sm text-brand-muted">
            Loading your projects...
          </Card>
        ) : projects.length === 0 ? (
          <Card>
            <EmptyState
              icon={FolderKanban}
              title="No projects added yet."
              description="Add your first academic, hackathon, or personal project to showcase your skills and populate your portfolio."
              actionLabel="Add Your First Project"
              onAction={openAdd}
            />
          </Card>
        ) : (
          <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
            {projects.map((p) => (
              <Card key={p.id} hover padding="p-0" className="overflow-hidden flex flex-col justify-between">
                <div>
                  {p.image ? (
                    <img src={p.image} alt={p.title} className="w-full h-40 object-cover border-b border-brand-border" />
                  ) : (
                    <div className="h-28 bg-gradient-to-br from-[#FCE7EF] via-[#FFF5F8] to-[#F5B8CC]/45 border-b border-brand-border flex items-end p-4">
                      <Badge tone="pink">{p.category}</Badge>
                    </div>
                  )}
                  <div className="p-5 space-y-3">
                    <h3 className="text-base font-bold text-brand-plum leading-snug">{p.title}</h3>
                    <p className="text-xs text-brand-muted leading-relaxed whitespace-pre-line">{p.description}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {(p.technologies || []).map((t) => (
                        <span key={t} className="px-2 py-0.5 rounded-md bg-brand-light/70 text-brand-deep text-[10.5px] font-semibold">
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="px-5 py-3.5 border-t border-brand-border bg-brand-blush/35 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 text-xs font-semibold">
                    {p.githubUrl && (
                      <a href={p.githubUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand-plum hover:text-brand-primary">
                        <Github className="w-3.5 h-3.5" /> Code
                      </a>
                    )}
                    {p.liveUrl && (
                      <a href={p.liveUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand-deep hover:text-brand-primary">
                        <ExternalLink className="w-3.5 h-3.5" /> Demo
                      </a>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <button onClick={() => openEdit(p)} aria-label="Edit project" className="p-1.5 rounded-lg text-brand-muted hover:text-brand-deep hover:bg-brand-light">
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => handleDelete(p)} aria-label="Delete project" className="p-1.5 rounded-lg text-brand-muted hover:text-brand-error hover:bg-[#FDECEF]">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )
      ) : (
        <div className="space-y-5">
          <Card padding="p-4" className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-bold text-brand-plum">Portfolio Template:</span>
              <button
                onClick={() => setTemplate('rose')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                  template === 'rose' ? 'bg-brand-light border-brand-primary text-brand-deep' : 'bg-white border-brand-border text-brand-muted'
                }`}
              >
                Rose Minimalist
              </button>
              <button
                onClick={() => setTemplate('studio')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                  template === 'studio' ? 'bg-brand-plum border-brand-plum text-white' : 'bg-white border-brand-border text-brand-muted'
                }`}
              >
                Plum Editorial Studio
              </button>
            </div>
            <Button variant="outline" size="sm" onClick={copyShareUrl}>
              <Copy className="w-3.5 h-3.5" /> Copy Portfolio URL
            </Button>
          </Card>

          <Card padding="p-4">
            <label className="text-xs font-bold text-brand-plum mb-1.5 block">
              Portfolio Hero Bio (updates preview live)
            </label>
            <textarea
              rows={2}
              value={portfolioBio}
              onChange={(e) => setPortfolioBio(e.target.value)}
              placeholder="Write a brief introduction about yourself..."
              className={inputClass}
            />
          </Card>

          <div className="rounded-[20px] border border-brand-border shadow-elevated overflow-hidden bg-white">
            <div className="h-9 bg-brand-blush border-b border-brand-border px-4 flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-brand-soft" />
              <span className="w-2.5 h-2.5 rounded-full bg-brand-dusty/70" />
              <span className="w-2.5 h-2.5 rounded-full bg-brand-primary/60" />
              <span className="ml-3 text-[11px] font-medium text-brand-muted bg-white px-3 py-0.5 rounded-full border border-brand-border truncate">
                {user.portfolioUrl || 'Portfolio Preview'}
              </span>
            </div>

            {template === 'rose' ? (
              <div className="p-6 sm:p-10 space-y-10 bg-gradient-to-b from-[#FFF5F8] to-white">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-brand-border pb-8">
                  <div className="space-y-3 max-w-xl">
                    <h2 className="text-3xl sm:text-4xl font-extrabold text-brand-plum tracking-tight">
                      {user.fullName || 'Your Name'}
                    </h2>
                    {(user.targetCareer || user.location) && (
                      <p className="text-sm font-semibold text-brand-primary">
                        {[user.targetCareer, user.location].filter(Boolean).join(' · ')}
                      </p>
                    )}
                    <p className="text-sm text-brand-muted leading-relaxed">
                      {portfolioBio || 'Add your bio above or in My Profile.'}
                    </p>
                    <div className="flex flex-wrap gap-3 pt-1">
                      {user.github && (
                        <a href={user.github} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-plum hover:text-brand-primary">
                          <Github className="w-4 h-4" /> GitHub
                        </a>
                      )}
                      {user.linkedin && (
                        <a href={user.linkedin} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-plum hover:text-brand-primary">
                          <Globe className="w-4 h-4" /> LinkedIn
                        </a>
                      )}
                      {user.email && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-plum">
                          <Mail className="w-4 h-4 text-brand-primary" /> {user.email}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="w-24 h-24 rounded-3xl bg-pink-gradient text-white text-3xl font-extrabold flex items-center justify-center shadow-pink shrink-0">
                    {user.avatarInitials || 'U'}
                  </div>
                </div>

                <div>
                  <h3 className="text-lg font-extrabold text-brand-plum mb-4">Projects</h3>
                  {projects.length === 0 ? (
                    <p className="text-xs text-brand-muted">No projects added yet.</p>
                  ) : (
                    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {projects.map((p) => (
                        <div key={p.id} className="p-5 rounded-2xl bg-white border border-brand-border shadow-soft space-y-2.5">
                          <Badge tone="neutral">{p.category}</Badge>
                          <h4 className="font-bold text-brand-plum text-sm">{p.title}</h4>
                          <p className="text-xs text-brand-muted leading-relaxed whitespace-pre-line">{p.description}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid md:grid-cols-2 gap-6 pt-4 border-t border-brand-border">
                  <div>
                    <h3 className="text-sm font-bold uppercase tracking-wider text-brand-plum mb-2.5">Skills</h3>
                    {user.skills.length === 0 ? (
                      <p className="text-xs text-brand-muted">No skills added yet.</p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {user.skills.map((s) => <Badge key={s} tone="pink">{s}</Badge>)}
                      </div>
                    )}
                  </div>
                  <div>
                    <h3 className="text-sm font-bold uppercase tracking-wider text-brand-plum mb-2.5">Education</h3>
                    <p className="text-xs text-brand-text flex items-start gap-2">
                      <GraduationCap className="w-4 h-4 text-brand-primary shrink-0 mt-0.5" />
                      {user.education || 'No education details added yet.'}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-[#49243B] text-white p-6 sm:p-10 space-y-10">
                <div className="grid md:grid-cols-12 gap-8 items-end border-b border-white/15 pb-8">
                  <div className="md:col-span-8 space-y-3">
                    <h2 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
                      {user.fullName || 'Your Name'}
                    </h2>
                    <p className="text-sm text-white/80 max-w-xl leading-relaxed">
                      {portfolioBio || 'Add your bio above or in My Profile.'}
                    </p>
                  </div>
                  <div className="md:col-span-4 md:text-right space-y-1 text-xs text-white/80">
                    {user.targetCareer && <div className="font-bold text-[#F5B8CC]">{user.targetCareer}</div>}
                    <div>{user.email}</div>
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="text-lg font-bold text-[#F5B8CC]">Projects</h3>
                  {projects.length === 0 ? (
                    <p className="text-xs text-white/75">No projects added yet.</p>
                  ) : (
                    <div className="grid md:grid-cols-2 gap-4">
                      {projects.map((p) => (
                        <div key={p.id} className="p-5 rounded-2xl bg-white/10 border border-white/15 space-y-2.5">
                          <h4 className="font-bold text-white">{p.title}</h4>
                          <p className="text-xs text-white/75 leading-relaxed whitespace-pre-line">{p.description}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? 'Edit Project' : 'Add New Project'}
        subtitle="Saved privately to your account."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button size="sm" loading={saving} onClick={handleSave}>
              {form.id ? 'Save Changes' : 'Add Project'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          <div>
            <label className="text-xs font-semibold text-brand-plum mb-1 block">Project Title *</label>
            <input className={inputClass} value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} placeholder="Your project title" />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-brand-plum mb-1 block">Category</label>
              <select className={inputClass} value={form.category} onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}>
                <option>Backend</option>
                <option>Frontend</option>
                <option>Full-Stack</option>
                <option>DSA &amp; Tools</option>
                <option>Data / ML</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-brand-plum mb-1 block">Technologies (comma-separated)</label>
              <input className={inputClass} value={form.technologies} onChange={(e) => setForm((p) => ({ ...p, technologies: e.target.value }))} placeholder="e.g., React, Node.js, SQL" />
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-brand-plum">Description</label>
              <button
                type="button"
                onClick={handleImprove}
                disabled={aiLoading}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-deep hover:text-brand-primary"
              >
                <Sparkles className="w-3 h-3" />
                {aiLoading ? 'Polishing...' : 'Polish with Gemini'}
              </button>
            </div>
            <textarea rows={3} className={inputClass} value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} placeholder="Briefly describe what problem it solves and what you built..." />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-brand-plum mb-1 block">GitHub URL</label>
              <input className={inputClass} value={form.githubUrl} onChange={(e) => setForm((p) => ({ ...p, githubUrl: e.target.value }))} placeholder="https://github.com/..." />
            </div>
            <div>
              <label className="text-xs font-semibold text-brand-plum mb-1 block">Live Demo URL</label>
              <input className={inputClass} value={form.liveUrl} onChange={(e) => setForm((p) => ({ ...p, liveUrl: e.target.value }))} placeholder="https://..." />
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold text-brand-plum mb-1 block">Project Cover Image (Optional, max 500 KB)</label>
            <label className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-dashed border-brand-soft bg-brand-blush/60 text-xs font-semibold text-brand-deep cursor-pointer hover:bg-brand-light/50">
              <Upload className="w-4 h-4" />
              <span>{form.image ? 'Replace uploaded image' : 'Upload screenshot / preview image'}</span>
              <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
            </label>
          </div>
        </form>
      </Modal>
    </div>
  );
}
