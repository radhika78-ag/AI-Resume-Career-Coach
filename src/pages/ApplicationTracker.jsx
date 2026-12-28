import React, { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Search,
  LayoutGrid,
  List,
  Calendar,
  Edit3,
  Trash2,
  ExternalLink,
  Briefcase,
  Sparkles,
  Trophy,
  Clock,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { backendApi } from '../services/apiService';
import PageHeader from '../components/common/PageHeader';
import Card from '../components/common/Card';
import Badge from '../components/common/Badge';
import Button from '../components/common/Button';
import Modal from '../components/common/Modal';
import EmptyState from '../components/common/EmptyState';

const COLUMNS = ['Applied', 'Assessment', 'Interview', 'Offer', 'Rejected'];

const STATUS_TONE = {
  Applied: 'pink',
  Assessment: 'warning',
  Interview: 'primary',
  Offer: 'success',
  Rejected: 'error',
};

const EMPTY_APP = {
  id: '',
  company: '',
  role: '',
  location: '',
  appliedDate: new Date().toISOString().slice(0, 10),
  status: 'Applied',
  interviewDate: '',
  link: '',
  notes: '',
};

const inputClass =
  'w-full px-3 py-2 text-sm rounded-[11px] border border-brand-border bg-brand-blush/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-soft';

export default function ApplicationTracker() {
  const { addToast } = useApp();

  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [view, setView] = useState('kanban');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [draggingId, setDraggingId] = useState(null);
  const [dragOverCol, setDragOverCol] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_APP);

  const loadApplications = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await backendApi.listApplications();
      setApplications(Array.isArray(res?.applications) ? res.applications : []);
    } catch (err) {
      setError(err.message || 'Failed to load job applications from the server.');
      setApplications([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadApplications();
  }, [loadApplications]);

  const filtered = applications.filter((a) => {
    const matchStatus = statusFilter === 'All' || a.status === statusFilter;
    const q = query.trim().toLowerCase();
    const matchQuery =
      !q || a.company.toLowerCase().includes(q) || a.role.toLowerCase().includes(q);
    return matchStatus && matchQuery;
  });

  const upcomingInterviews = applications.filter(
    (a) => a.status === 'Interview' && a.interviewDate
  );

  const stats = {
    total: applications.length,
    interviews: applications.filter((a) => a.status === 'Interview').length,
    offers: applications.filter((a) => a.status === 'Offer').length,
    inProgress: applications.filter((a) =>
      ['Applied', 'Assessment', 'Interview'].includes(a.status)
    ).length,
  };

  const openAdd = (presetStatus = 'Applied') => {
    setForm({ ...EMPTY_APP, status: presetStatus });
    setModalOpen(true);
  };

  const openEdit = (app) => {
    setForm(app);
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.company.trim() || !form.role.trim()) {
      addToast('Company and Job Role are required.', 'error');
      return;
    }
    setSaving(true);
    try {
      if (form.id) {
        const res = await backendApi.updateApplication(form.id, form);
        setApplications((prev) =>
          prev.map((a) => (a.id === form.id ? res.application : a))
        );
        addToast(`Updated ${res.application.company} application.`, 'success');
      } else {
        const res = await backendApi.createApplication(form);
        setApplications((prev) => [res.application, ...prev]);
        addToast(`Added ${res.application.company} to tracker!`, 'success');
      }
      setModalOpen(false);
    } catch (err) {
      addToast(err.message || 'Failed to save application.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (app) => {
    try {
      await backendApi.deleteApplication(app.id);
      setApplications((prev) => prev.filter((a) => a.id !== app.id));
      addToast(`Removed ${app.company} application.`, 'info');
    } catch (err) {
      addToast(err.message || 'Failed to delete application.', 'error');
    }
  };

  const moveStatus = async (id, newStatus) => {
    const target = applications.find((a) => a.id === id);
    if (!target || target.status === newStatus) return;
    try {
      const res = await backendApi.updateApplication(id, { status: newStatus });
      setApplications((prev) => prev.map((a) => (a.id === id ? res.application : a)));
      addToast(`${target.company} moved to ${newStatus}`, 'success');
    } catch (err) {
      addToast(err.message || 'Failed to update status.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        label="Career Development"
        title="Stay Organised. Stay Ahead."
        description="Track every real application you submit across Applied, Assessment, Interview, Offer, and Rejected stages."
        actions={
          <Button size="sm" onClick={() => openAdd('Applied')}>
            <Plus className="w-4 h-4" />
            Add Application
          </Button>
        }
      />

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#FDECEF] border border-[#F7CBD2] text-xs text-[#9C2F3D]">
          <div className="flex items-center gap-2 font-medium">
            <AlertCircle className="w-4 h-4 text-brand-error shrink-0" />
            <span>{error}</span>
          </div>
          <Button variant="outline" size="sm" onClick={loadApplications}>
            <RefreshCw className="w-3.5 h-3.5" /> Retry
          </Button>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Applications', val: stats.total, icon: Briefcase, bg: 'bg-brand-light text-brand-primary' },
          { label: 'Interviews Scheduled', val: stats.interviews, icon: Calendar, bg: 'bg-[#FDF4E6] text-brand-warning' },
          { label: 'Offers Received', val: stats.offers, icon: Trophy, bg: 'bg-[#E7F6F2] text-brand-success' },
          { label: 'In Progress', val: stats.inProgress, icon: Clock, bg: 'bg-[#FCE7EF] text-brand-deep' },
        ].map((s) => {
          const Icon = s.icon;
          return (
            <Card key={s.label} padding="p-4" className="flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-brand-muted">{s.label}</div>
                <div className="text-2xl font-extrabold text-brand-plum mt-0.5 tabular-nums">{s.val}</div>
              </div>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${s.bg}`}>
                <Icon className="w-5 h-5" />
              </div>
            </Card>
          );
        })}
      </div>

      {/* Controls Bar */}
      <Card padding="p-4" className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 text-brand-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search company or role..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-[10px] border border-brand-border bg-brand-blush/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-soft"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-xs font-semibold rounded-[10px] border border-brand-border bg-white text-brand-plum focus:outline-none focus:ring-2 focus:ring-brand-soft"
          >
            <option value="All">All Statuses</option>
            {COLUMNS.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-brand-blush border border-brand-border w-fit">
          <button
            onClick={() => setView('kanban')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              view === 'kanban' ? 'bg-white text-brand-deep shadow-sm' : 'text-brand-muted'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" /> Kanban
          </button>
          <button
            onClick={() => setView('list')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              view === 'list' ? 'bg-white text-brand-deep shadow-sm' : 'text-brand-muted'
            }`}
          >
            <List className="w-3.5 h-3.5" /> List
          </button>
        </div>
      </Card>

      {loading ? (
        <Card className="py-12 text-center text-sm text-brand-muted">
          Loading your job applications...
        </Card>
      ) : applications.length === 0 ? (
        <Card>
          <EmptyState
            icon={Briefcase}
            title="No job applications added yet."
            description="Start tracking roles you apply to, upcoming interviews, and personal notes in one organised place."
            actionLabel="Add Your First Application"
            onAction={() => openAdd('Applied')}
          />
        </Card>
      ) : view === 'kanban' ? (
        <div className="overflow-x-auto pb-3 scrollbar-thin">
          <div className="grid grid-cols-5 gap-4 min-w-[1060px]">
            {COLUMNS.map((col) => {
              const items = filtered.filter((a) => a.status === col);
              const isOver = dragOverCol === col;
              return (
                <div
                  key={col}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverCol(col);
                  }}
                  onDragLeave={() => setDragOverCol('')}
                  onDrop={() => {
                    if (draggingId) moveStatus(draggingId, col);
                    setDraggingId(null);
                    setDragOverCol('');
                  }}
                  className={`rounded-2xl border p-3 min-h-[340px] flex flex-col gap-3 transition-colors ${
                    isOver
                      ? 'bg-brand-light/70 border-brand-primary'
                      : 'bg-brand-blush/70 border-brand-border'
                  }`}
                >
                  <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-brand-plum">{col}</span>
                      <Badge tone={STATUS_TONE[col]}>{items.length}</Badge>
                    </div>
                    <button
                      onClick={() => openAdd(col)}
                      className="text-brand-muted hover:text-brand-primary p-1 rounded"
                      aria-label={`Add to ${col}`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="space-y-2.5 flex-1">
                    {items.map((app) => (
                      <div
                        key={app.id}
                        draggable
                        onDragStart={() => setDraggingId(app.id)}
                        onDragEnd={() => {
                          setDraggingId(null);
                          setDragOverCol('');
                        }}
                        className="bg-white rounded-xl border border-brand-border p-3.5 shadow-soft hover:border-brand-soft hover:shadow-card transition-all cursor-grab active:cursor-grabbing space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h4 className="text-xs font-bold text-brand-plum truncate">{app.company}</h4>
                            <p className="text-[11px] text-brand-muted mt-0.5 leading-snug">{app.role}</p>
                          </div>
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button onClick={() => openEdit(app)} className="p-1 text-brand-muted hover:text-brand-deep" aria-label="Edit">
                              <Edit3 className="w-3 h-3" />
                            </button>
                            <button onClick={() => handleDelete(app)} className="p-1 text-brand-muted hover:text-brand-error" aria-label="Delete">
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        {app.appliedDate && (
                          <div className="text-[10.5px] text-brand-muted">Applied: {app.appliedDate}</div>
                        )}

                        {app.interviewDate && (
                          <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-brand-light text-brand-deep text-[10px] font-semibold">
                            <Calendar className="w-3 h-3" /> Interview: {app.interviewDate}
                          </div>
                        )}

                        <select
                          value={app.status}
                          onChange={(e) => moveStatus(app.id, e.target.value)}
                          aria-label="Change status"
                          className="w-full px-2 py-1 text-[10.5px] font-semibold rounded-lg border border-brand-border bg-brand-blush/50 text-brand-plum focus:outline-none"
                        >
                          {COLUMNS.map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <Card padding="p-0" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-brand-blush border-b border-brand-border text-brand-plum">
                <tr>
                  <th className="px-4 py-3 font-bold">Company</th>
                  <th className="px-4 py-3 font-bold">Role</th>
                  <th className="px-4 py-3 font-bold">Applied</th>
                  <th className="px-4 py-3 font-bold">Status</th>
                  <th className="px-4 py-3 font-bold">Interview Date</th>
                  <th className="px-4 py-3 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border/70">
                {filtered.map((app) => (
                  <tr key={app.id} className="hover:bg-brand-blush/40 transition-colors">
                    <td className="px-4 py-3 font-bold text-brand-plum">{app.company}</td>
                    <td className="px-4 py-3 text-brand-text">{app.role}</td>
                    <td className="px-4 py-3 text-brand-muted">{app.appliedDate || '—'}</td>
                    <td className="px-4 py-3">
                      <select
                        value={app.status}
                        onChange={(e) => moveStatus(app.id, e.target.value)}
                        className="px-2 py-1 rounded-lg border border-brand-border bg-white text-[11px] font-semibold text-brand-plum"
                      >
                        {COLUMNS.map((c) => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-brand-muted">{app.interviewDate || '—'}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {app.link && (
                          <a href={app.link} target="_blank" rel="noreferrer" className="p-1.5 text-brand-muted hover:text-brand-primary" aria-label="Job link">
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <button onClick={() => openEdit(app)} className="p-1.5 text-brand-muted hover:text-brand-deep" aria-label="Edit">
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => handleDelete(app)} className="p-1.5 text-brand-muted hover:text-brand-error" aria-label="Delete">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <div className="grid md:grid-cols-2 gap-5">
        <Card className="space-y-3">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-brand-primary" />
            <h3 className="text-base font-bold text-brand-plum">Upcoming Interviews</h3>
          </div>
          {upcomingInterviews.length === 0 ? (
            <p className="text-xs text-brand-muted">No scheduled interviews yet.</p>
          ) : (
            <div className="space-y-2.5">
              {upcomingInterviews.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-brand-blush/60 border border-brand-border">
                  <div>
                    <div className="text-xs font-bold text-brand-plum">{item.company} — {item.role}</div>
                    <div className="text-[11px] text-brand-muted mt-0.5">{item.notes || 'No notes added yet.'}</div>
                  </div>
                  <Badge tone="primary">{item.interviewDate}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card highlighted className="flex items-start gap-3">
          <Sparkles className="w-5 h-5 text-brand-primary shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-brand-plum">Drag-and-Drop Pipeline</h3>
            <p className="text-xs text-brand-deep leading-relaxed">
              On desktop, drag any card between Applied, Assessment, Interview, Offer, and Rejected
              columns. On mobile or touchscreens, use the status dropdown on each card.
            </p>
          </div>
        </Card>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? 'Edit Application' : 'Add Job Application'}
        subtitle="Saved privately to your account."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button size="sm" loading={saving} onClick={handleSave}>
              {form.id ? 'Save Changes' : 'Add Application'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-brand-plum mb-1 block">Company *</label>
              <input className={inputClass} value={form.company} onChange={(e) => setForm((p) => ({ ...p, company: e.target.value }))} placeholder="Company name" />
            </div>
            <div>
              <label className="text-xs font-semibold text-brand-plum mb-1 block">Job Role *</label>
              <input className={inputClass} value={form.role} onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))} placeholder="Role title" />
            </div>
            <div>
              <label className="text-xs font-semibold text-brand-plum mb-1 block">Status</label>
              <select className={inputClass} value={form.status} onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}>
                {COLUMNS.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-brand-plum mb-1 block">Application Date</label>
              <input type="date" className={inputClass} value={form.appliedDate} onChange={(e) => setForm((p) => ({ ...p, appliedDate: e.target.value }))} />
            </div>
            <div>
              <label className="text-xs font-semibold text-brand-plum mb-1 block">Interview Date (Optional)</label>
              <input type="date" className={inputClass} value={form.interviewDate} onChange={(e) => setForm((p) => ({ ...p, interviewDate: e.target.value }))} />
            </div>
            <div>
              <label className="text-xs font-semibold text-brand-plum mb-1 block">Job Posting Link</label>
              <input className={inputClass} value={form.link} onChange={(e) => setForm((p) => ({ ...p, link: e.target.value }))} placeholder="https://..." />
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold text-brand-plum mb-1 block">Personal Notes</label>
            <textarea rows={3} className={inputClass} value={form.notes} onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))} placeholder="Topics to revise, referral contact, deadlines..." />
          </div>
        </form>
      </Modal>
    </div>
  );
}
