import React, { useState, useEffect } from 'react';
import { User, Bell, Palette, Shield, Lock, Save } from 'lucide-react';
import { useApp } from '../context/AppContext';
import PageHeader from '../components/common/PageHeader';
import Card from '../components/common/Card';
import Button from '../components/common/Button';

const TABS = [
  { id: 'account', label: 'Account', icon: User },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'theme', label: 'Theme', icon: Palette },
  { id: 'privacy', label: 'Privacy', icon: Shield },
  { id: 'security', label: 'Password', icon: Lock },
];

const inputClass =
  'w-full px-3.5 py-2.5 text-sm rounded-[11px] border border-brand-border bg-brand-blush/35 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-soft';

function ToggleRow({ title, desc, checked, onChange }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3.5 border-b border-brand-border/70 last:border-b-0">
      <div>
        <div className="text-sm font-bold text-brand-plum">{title}</div>
        <div className="text-xs text-brand-muted mt-0.5">{desc}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${
          checked ? 'bg-brand-primary' : 'bg-brand-border'
        }`}
      >
        <span
          className={`block w-4 h-4 rounded-full bg-white shadow-sm transform transition-transform mt-1 ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}

export default function Settings() {
  const { user, saveProfileToBackend, settings, setSettings, addToast } = useApp();
  const [activeTab, setActiveTab] = useState('account');
  const [accountName, setAccountName] = useState(user.fullName || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setAccountName(user.fullName || '');
  }, [user.fullName]);

  const toggleSetting = (key, val) => {
    setSettings((prev) => ({ ...prev, [key]: val }));
    addToast('Preference updated.', 'info');
  };

  const saveAccount = async (e) => {
    e.preventDefault();
    if (!accountName.trim()) {
      addToast('Full name cannot be empty.', 'error');
      return;
    }
    setSaving(true);
    try {
      await saveProfileToBackend({ fullName: accountName.trim() });
      addToast('Account settings saved!', 'success');
    } catch (err) {
      addToast(err.message || 'Could not update account settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        label="Account"
        title="Settings"
        description="Customise your account details, notifications, workspace preferences, and privacy settings."
      />

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <Card padding="p-2.5" className="lg:col-span-3 space-y-1">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                  active
                    ? 'bg-brand-light text-brand-deep shadow-sm'
                    : 'text-brand-muted hover:bg-brand-blush hover:text-brand-plum'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-brand-primary' : ''}`} />
                {t.label}
              </button>
            );
          })}
        </Card>

        <Card className="lg:col-span-9">
          {activeTab === 'account' && (
            <form onSubmit={saveAccount} className="space-y-5">
              <div>
                <h3 className="text-lg font-bold text-brand-plum">Account Settings</h3>
                <p className="text-xs text-brand-muted mt-0.5">Update your workspace display name.</p>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-brand-plum mb-1 block">Full Name</label>
                  <input className={inputClass} value={accountName} onChange={(e) => setAccountName(e.target.value)} />
                </div>
                <div>
                  <label className="text-xs font-semibold text-brand-plum mb-1 block">Email Address</label>
                  <input type="email" disabled className={`${inputClass} opacity-70 cursor-not-allowed`} value={user.email || ''} />
                </div>
              </div>
              <Button type="submit" size="sm" loading={saving}>
                <Save className="w-4 h-4" /> Save Account Settings
              </Button>
            </form>
          )}

          {activeTab === 'notifications' && (
            <div>
              <h3 className="text-lg font-bold text-brand-plum mb-1">Notification Preferences</h3>
              <p className="text-xs text-brand-muted mb-4">Manage reminder preferences for your workspace.</p>
              <ToggleRow
                title="Interview Reminders"
                desc="Highlight upcoming scheduled interviews in your tracker."
                checked={settings.interviewReminders}
                onChange={(v) => toggleSetting('interviewReminders', v)}
              />
              <ToggleRow
                title="Weekly Progress Digest"
                desc="Enable weekly digest preference for future email updates."
                checked={settings.weeklyDigest}
                onChange={(v) => toggleSetting('weeklyDigest', v)}
              />
              <ToggleRow
                title="AI Career Tips"
                desc="Show helpful guidance banners inside workspace modules."
                checked={settings.aiTips}
                onChange={(v) => toggleSetting('aiTips', v)}
              />
            </div>
          )}

          {activeTab === 'theme' && (
            <div className="space-y-5">
              <div>
                <h3 className="text-lg font-bold text-brand-plum">Theme Preferences</h3>
                <p className="text-xs text-brand-muted mt-0.5">Pink remains the core brand identity across the workspace.</p>
              </div>
              <div className="grid sm:grid-cols-3 gap-3">
                {[
                  { id: 'rose', label: 'Signature Rose Pink', hex: '#D65D8B' },
                  { id: 'deep', label: 'Deep Rose Plum', hex: '#A83F70' },
                  { id: 'soft', label: 'Dusty Blush', hex: '#E88EAF' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => toggleSetting('accentTone', opt.id)}
                    className={`p-4 rounded-2xl border text-left transition-all ${
                      settings.accentTone === opt.id
                        ? 'border-brand-primary bg-brand-light/60 shadow-sm'
                        : 'border-brand-border bg-white hover:bg-brand-blush'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-full mb-2 border-2 border-white shadow-sm" style={{ backgroundColor: opt.hex }} />
                    <div className="text-xs font-bold text-brand-plum">{opt.label}</div>
                    <div className="text-[11px] text-brand-muted">{opt.hex}</div>
                  </button>
                ))}
              </div>
              <ToggleRow
                title="Compact Card Density"
                desc="Reduce extra vertical padding for smaller laptop screens."
                checked={settings.compactMode}
                onChange={(v) => toggleSetting('compactMode', v)}
              />
            </div>
          )}

          {activeTab === 'privacy' && (
            <div>
              <h3 className="text-lg font-bold text-brand-plum mb-1">Privacy Settings</h3>
              <p className="text-xs text-brand-muted mb-4">Control what appears on your portfolio preview.</p>
              <ToggleRow
                title="Public Portfolio Preview"
                desc="Preference for sharing your portfolio publicly once hosted."
                checked={settings.profilePublic}
                onChange={(v) => toggleSetting('profilePublic', v)}
              />
              <ToggleRow
                title="Show Email on Portfolio"
                desc="Display your direct contact email inside portfolio templates."
                checked={settings.showEmailOnPortfolio}
                onChange={(v) => toggleSetting('showEmailOnPortfolio', v)}
              />
            </div>
          )}

          {activeTab === 'security' && (
            <div className="space-y-3">
              <h3 className="text-lg font-bold text-brand-plum">Password &amp; Security</h3>
              <p className="text-sm text-brand-muted leading-relaxed">
                Your password is hashed using scrypt and stored securely on the backend. Self-service password change will be added in an upcoming update.
              </p>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
