import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  FolderOpen,
  FilePlus2,
  ScanSearch,
  Target,
  Building2,
  GitCompareArrows,
  Map,
  FolderKanban,
  Briefcase,
  Mic,
  UserCircle2,
  Settings,
  HelpCircle,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import BrandLogo from '../common/BrandLogo';
import { useApp } from '../../context/AppContext';

export const navSections = [
  {
    label: 'OVERVIEW',
    items: [{ to: '/dashboard', title: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    label: 'RESUME STUDIO',
    items: [
      { to: '/resume-library', title: 'Resume Library', icon: FolderOpen },
      { to: '/resume-creator', title: 'Resume Creator', icon: FilePlus2 },
      { to: '/resume-analyzer', title: 'Resume Analyzer', icon: ScanSearch },
    ],
  },
  {
    label: 'CAREER INTELLIGENCE',
    items: [
      { to: '/job-matcher', title: 'Job Matcher', icon: Target },
      { to: '/company-research', title: 'Company Research', icon: Building2 },
      { to: '/career-gap', title: 'Career Gap Analysis', icon: GitCompareArrows },
    ],
  },
  {
    label: 'CAREER DEVELOPMENT',
    items: [
      { to: '/career-roadmap', title: 'Career Roadmap', icon: Map },
      { to: '/portfolio', title: 'Portfolio Builder', icon: FolderKanban },
      { to: '/applications', title: 'Application Tracker', icon: Briefcase },
      { to: '/mock-interview', title: 'AI Mock Interview', icon: Mic },
    ],
  },
  {
    label: 'ACCOUNT',
    items: [
      { to: '/profile', title: 'My Profile', icon: UserCircle2 },
      { to: '/settings', title: 'Settings', icon: Settings },
      { to: '/help', title: 'Help & Support', icon: HelpCircle },
    ],
  },
];

export default function Sidebar({ collapsed, onToggleCollapse, mobileOpen, onCloseMobile }) {
  const { user } = useApp();
  const location = useLocation();

  const renderContent = (isMobile = false) => {
    const isMini = !isMobile && collapsed;
    return (
      <div className="flex flex-col h-full bg-white border-r border-brand-border">
        {/* Header / Logo */}
        <div
          className={`flex items-center h-16 border-b border-brand-border shrink-0 ${
            isMini ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <NavLink to="/" onClick={onCloseMobile} className="overflow-hidden">
            <BrandLogo compact={isMini} />
          </NavLink>
          {isMobile && (
            <button
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="p-1.5 rounded-lg text-brand-muted hover:bg-brand-light hover:text-brand-plum"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto scrollbar-thin px-3 py-4 space-y-5">
          {navSections.map((section) => (
            <div key={section.label}>
              {!isMini ? (
                <div className="px-3 mb-1.5 text-[10px] font-bold tracking-[0.1em] text-brand-muted/85">
                  {section.label}
                </div>
              ) : (
                <div className="mx-auto w-6 h-px bg-brand-border mb-2" />
              )}
              <ul className="space-y-0.5">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const active = location.pathname === item.to;
                  return (
                    <li key={item.to} className="relative group">
                      <NavLink
                        to={item.to}
                        onClick={onCloseMobile}
                        className={`flex items-center gap-3 rounded-[11px] text-[13px] font-medium transition-all duration-150 ${
                          isMini ? 'justify-center p-2.5' : 'px-3 py-2'
                        } ${
                          active
                            ? 'bg-brand-light text-brand-deep font-semibold shadow-sm shadow-brand-soft/40'
                            : 'text-brand-text/85 hover:bg-brand-blush hover:text-brand-plum'
                        }`}
                      >
                        <Icon
                          className={`w-[18px] h-[18px] shrink-0 transition-colors ${
                            active
                              ? 'text-brand-primary'
                              : 'text-brand-muted group-hover:text-brand-primary'
                          }`}
                        />
                        {!isMini && <span className="truncate">{item.title}</span>}
                        {!isMini && active && (
                          <span className="ml-auto w-1.5 h-1.5 rounded-full bg-brand-primary shrink-0" />
                        )}
                      </NavLink>
                      {isMini && (
                        <div className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-2.5 z-50 px-2.5 py-1.5 rounded-lg bg-brand-plum text-white text-xs font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity shadow-elevated">
                          {item.title}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Bottom User Profile & Collapse Button */}
        <div className="border-t border-brand-border p-3 space-y-2 shrink-0 bg-brand-blush/30">
          <NavLink
            to="/profile"
            onClick={onCloseMobile}
            className={`flex items-center gap-2.5 rounded-xl p-2 hover:bg-brand-light/70 transition-colors ${
              isMini ? 'justify-center' : ''
            }`}
          >
            <div className="w-9 h-9 rounded-full bg-pink-gradient text-white text-xs font-bold flex items-center justify-center shrink-0 shadow-sm">
              {user.avatarInitials || 'U'}
            </div>
            {!isMini && (
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-semibold text-brand-plum truncate">
                  {user.fullName}
                </div>
                <div className="text-[11px] text-brand-muted truncate">{user.targetCareer}</div>
              </div>
            )}
          </NavLink>

          {!isMobile && (
            <button
              onClick={onToggleCollapse}
              className="w-full flex items-center justify-center gap-2 py-1.5 px-2 rounded-lg text-[11px] font-semibold text-brand-muted hover:text-brand-deep hover:bg-brand-light/70 transition-colors"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <>
                  <ChevronLeft className="w-4 h-4" />
                  <span>Collapse Sidebar</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block fixed top-0 left-0 bottom-0 z-30 transition-all duration-200 ease-out no-print ${
          collapsed ? 'w-[76px]' : 'w-[258px]'
        }`}
      >
        {renderContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex no-print">
          <div
            className="fixed inset-0 bg-brand-plum/35 backdrop-blur-[2px]"
            onClick={onCloseMobile}
          />
          <aside className="relative w-[272px] max-w-[85vw] h-full shadow-elevated z-10">
            {renderContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
