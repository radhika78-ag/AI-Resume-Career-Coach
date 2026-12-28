import React, { useState, useEffect } from 'react';
import {
  Edit3,
  Mail,
  MapPin,
  Phone,
  GraduationCap,
  Briefcase,
  Github,
  Linkedin,
  Globe,
  Check,
  X,
  Plus,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import PageHeader from '../components/common/PageHeader';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import Badge from '../components/common/Badge';

const inputClass =
  'w-full px-3 py-2 text-sm rounded-[11px] border border-brand-border bg-brand-blush/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-soft';

export default function Profile() {
  const { user, saveProfileToBackend, addToast } = useApp();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState(user);
  const [newSkill, setNewSkill] = useState('');

  useEffect(() => {
    if (!editing) setDraft(user);
  }, [user, editing]);

  const startEdit = () => {
    setDraft(user);
    setEditing(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!draft.fullName.trim()) {
      addToast('Full name is required.', 'error');
      return;
    }
    setSaving(true);
    try {
      await saveProfileToBackend({
        fullName: draft.fullName,
        headline: draft.headline,
        targetCareer: draft.targetCareer,
        bio: draft.bio,
        phone: draft.phone,
        location: draft.location,
        education: draft.education,
        skills: draft.skills,
        experience: draft.experience,
        linkedin: draft.linkedin,
        github: draft.github,
        portfolioUrl: draft.portfolioUrl,
      });
      setEditing(false);
      addToast('Profile saved to your account!', 'success');
    } catch (err) {
      addToast(err.message || 'Could not save profile changes.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const addSkill = () => {
    const clean = newSkill.trim();
    if (!clean || draft.skills.includes(clean)) return setNewSkill('');
    setDraft((p) => ({ ...p, skills: [...p.skills, clean] }));
    setNewSkill('');
  };

  const removeSkill = (s) => {
    setDraft((p) => ({ ...p, skills: p.skills.filter((item) => item !== s) }));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        label="Account"
        title="My Profile"
        description="Manage your real personal details, education, target career role, skills, and social links stored privately in your account."
        actions={
          !editing ? (
            <Button size="sm" onClick={startEdit}>
              <Edit3 className="w-4 h-4" />
              Edit Profile
            </Button>
          ) : (
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setEditing(false)}>
                <X className="w-4 h-4" /> Cancel
              </Button>
              <Button size="sm" onClick={handleSave} loading={saving}>
                <Check className="w-4 h-4" /> Save Changes
              </Button>
            </div>
          )
        }
      />

      <Card padding="p-0" className="overflow-hidden">
        <div className="h-28 bg-gradient-to-r from-[#D65D8B] via-[#E88EAF] to-[#FCE7EF]" />
        <div className="px-6 pb-6 -mt-12 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-end gap-4">
            <div className="w-24 h-24 rounded-3xl bg-pink-gradient border-4 border-white shadow-elevated text-white text-2xl font-extrabold flex items-center justify-center shrink-0">
              {user.avatarInitials || 'U'}
            </div>
            <div className="pb-1">
              <h2 className="text-2xl font-extrabold text-brand-plum">{user.fullName || 'Your Name'}</h2>
              <p className="text-sm text-brand-muted">
                {user.headline || 'Add a headline using Edit Profile'}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-brand-muted mt-1.5">
                {user.email && (
                  <span className="inline-flex items-center gap-1"><Mail className="w-3.5 h-3.5 text-brand-primary" />{user.email}</span>
                )}
                {user.location && (
                  <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-brand-primary" />{user.location}</span>
                )}
                {user.phone && (
                  <span className="inline-flex items-center gap-1"><Phone className="w-3.5 h-3.5 text-brand-primary" />{user.phone}</span>
                )}
              </div>
            </div>
          </div>
          {user.targetCareer && <Badge tone="pink" dot>Target: {user.targetCareer}</Badge>}
        </div>
      </Card>

      {editing ? (
        <Card>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-brand-plum mb-1 block">Full Name</label>
                <input className={inputClass} value={draft.fullName} onChange={(e) => setDraft((p) => ({ ...p, fullName: e.target.value }))} />
              </div>
              <div>
                <label className="text-xs font-semibold text-brand-plum mb-1 block">Phone</label>
                <input className={inputClass} value={draft.phone} onChange={(e) => setDraft((p) => ({ ...p, phone: e.target.value }))} />
              </div>
              <div>
                <label className="text-xs font-semibold text-brand-plum mb-1 block">Location</label>
                <input className={inputClass} value={draft.location} onChange={(e) => setDraft((p) => ({ ...p, location: e.target.value }))} />
              </div>
              <div>
                <label className="text-xs font-semibold text-brand-plum mb-1 block">Target Career</label>
                <input className={inputClass} value={draft.targetCareer} onChange={(e) => setDraft((p) => ({ ...p, targetCareer: e.target.value }))} placeholder="e.g., Java Developer" />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-brand-plum mb-1 block">Headline</label>
                <input className={inputClass} value={draft.headline} onChange={(e) => setDraft((p) => ({ ...p, headline: e.target.value }))} placeholder="e.g., Final-Year CS Student" />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-brand-plum mb-1 block">Education Summary</label>
                <input className={inputClass} value={draft.education} onChange={(e) => setDraft((p) => ({ ...p, education: e.target.value }))} placeholder="Degree, university, graduation year" />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-brand-plum mb-1 block">Short Bio</label>
                <textarea rows={3} className={inputClass} value={draft.bio} onChange={(e) => setDraft((p) => ({ ...p, bio: e.target.value }))} />
              </div>
              <div>
                <label className="text-xs font-semibold text-brand-plum mb-1 block">LinkedIn URL</label>
                <input className={inputClass} value={draft.linkedin} onChange={(e) => setDraft((p) => ({ ...p, linkedin: e.target.value }))} placeholder="https://linkedin.com/in/..." />
              </div>
              <div>
                <label className="text-xs font-semibold text-brand-plum mb-1 block">GitHub URL</label>
                <input className={inputClass} value={draft.github} onChange={(e) => setDraft((p) => ({ ...p, github: e.target.value }))} placeholder="https://github.com/..." />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-brand-plum mb-1 block">Portfolio URL</label>
                <input className={inputClass} value={draft.portfolioUrl} onChange={(e) => setDraft((p) => ({ ...p, portfolioUrl: e.target.value }))} placeholder="https://..." />
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-brand-border">
              <label className="text-xs font-semibold text-brand-plum block">Skills</label>
              <div className="flex gap-2">
                <input
                  className={inputClass}
                  value={newSkill}
                  onChange={(e) => setNewSkill(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addSkill();
                    }
                  }}
                  placeholder="Add a skill..."
                />
                <Button type="button" size="sm" onClick={addSkill}>
                  <Plus className="w-4 h-4" /> Add
                </Button>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {draft.skills.map((s) => (
                  <span key={s} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-brand-light text-brand-deep text-xs font-semibold">
                    {s}
                    <button type="button" onClick={() => removeSkill(s)} className="hover:text-brand-error">×</button>
                  </span>
                ))}
              </div>
            </div>
          </form>
        </Card>
      ) : (
        <div className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-5">
            <Card className="space-y-2.5">
              <h3 className="text-base font-bold text-brand-plum">About</h3>
              <p className="text-sm text-brand-muted leading-relaxed">
                {user.bio || 'No bio added yet. Click Edit Profile to tell employers about yourself.'}
              </p>
            </Card>

            <Card className="space-y-3">
              <div className="flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-brand-primary" />
                <h3 className="text-base font-bold text-brand-plum">Education</h3>
              </div>
              <p className="text-sm text-brand-muted bg-brand-blush/60 border border-brand-border rounded-xl p-3.5">
                {user.education || 'No education details added yet.'}
              </p>
            </Card>

            <Card className="space-y-3">
              <div className="flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-brand-primary" />
                <h3 className="text-base font-bold text-brand-plum">Experience &amp; Internships</h3>
              </div>
              {user.experience.length === 0 ? (
                <p className="text-xs text-brand-muted">No experience entries added yet.</p>
              ) : (
                user.experience.map((exp, idx) => (
                  <div key={idx} className="p-3.5 rounded-xl bg-brand-blush/60 border border-brand-border space-y-1">
                    <div className="flex flex-wrap justify-between gap-2">
                      <span className="text-sm font-bold text-brand-plum">{exp.role} · {exp.company}</span>
                      <Badge tone="neutral">{exp.period}</Badge>
                    </div>
                    <p className="text-xs text-brand-muted leading-relaxed">{exp.summary}</p>
                  </div>
                ))
              )}
            </Card>
          </div>

          <div className="lg:col-span-5 space-y-5">
            <Card className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-brand-plum">Skills ({user.skills.length})</h3>
                {user.skills.length > 0 && <Badge tone="pink">Saved</Badge>}
              </div>
              {user.skills.length === 0 ? (
                <p className="text-xs text-brand-muted">No skills added yet.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {user.skills.map((s) => (
                    <span key={s} className="px-3 py-1 rounded-full bg-brand-light text-brand-deep text-xs font-semibold border border-brand-soft/60">
                      {s}
                    </span>
                  ))}
                </div>
              )}
            </Card>

            <Card className="space-y-3">
              <h3 className="text-base font-bold text-brand-plum">Social &amp; Portfolio Links</h3>
              {!user.linkedin && !user.github && !user.portfolioUrl ? (
                <p className="text-xs text-brand-muted">No social or portfolio links added yet.</p>
              ) : (
                <div className="space-y-2.5 text-xs">
                  {user.linkedin && (
                    <a href={user.linkedin} target="_blank" rel="noreferrer" className="flex items-center justify-between p-3 rounded-xl bg-brand-blush/60 border border-brand-border hover:border-brand-soft transition-colors">
                      <span className="inline-flex items-center gap-2 font-semibold text-brand-plum">
                        <Linkedin className="w-4 h-4 text-brand-primary" /> LinkedIn Profile
                      </span>
                      <span className="text-brand-deep font-bold">Open →</span>
                    </a>
                  )}
                  {user.github && (
                    <a href={user.github} target="_blank" rel="noreferrer" className="flex items-center justify-between p-3 rounded-xl bg-brand-blush/60 border border-brand-border hover:border-brand-soft transition-colors">
                      <span className="inline-flex items-center gap-2 font-semibold text-brand-plum">
                        <Github className="w-4 h-4 text-brand-primary" /> GitHub Profile
                      </span>
                      <span className="text-brand-deep font-bold">Open →</span>
                    </a>
                  )}
                  {user.portfolioUrl && (
                    <a href={user.portfolioUrl} target="_blank" rel="noreferrer" className="flex items-center justify-between p-3 rounded-xl bg-brand-blush/60 border border-brand-border hover:border-brand-soft transition-colors">
                      <span className="inline-flex items-center gap-2 font-semibold text-brand-plum">
                        <Globe className="w-4 h-4 text-brand-primary" /> Portfolio Website
                      </span>
                      <span className="text-brand-deep font-bold">Open →</span>
                    </a>
                  )}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
