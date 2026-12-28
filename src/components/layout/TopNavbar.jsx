import React, { useState, useRef, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Menu,
  Search,
  Bell,
  HelpCircle,
  ChevronRight,
  User,
  Settings,
  LogOut,
  CheckCheck,
  Home,
  FileText,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { navSections } from './Sidebar';

const allNavItems = navSections.flatMap((s) => s.items);

export default function TopNavbar({ onOpenMobile }) {
  const {
    user,
    activeLibraryResume,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    logoutWithBackend,
    addToast,
  } = useApp();
  const location = useLocation();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const notifRef = useRef(null);
  const profileRef = useRef(null);
  const searchRef = useRef(null);

  const currentNav = allNavItems.find((i) => i.to === location.pathname);
  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setShowNotifications(false);
      if (profileRef.current && !profileRef.current.contains(e.target)) setShowProfileMenu(false);
      if (searchRef.current && !searchRef.current.contains(e.target)) setShowSearchResults(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const searchMatches = searchQuery.trim()
    ? allNavItems.filter((item) =>
        item.title.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : [];

  const handleLogout = async () => {
    await logoutWithBackend();
    addToast('Signed out successfully.', 'info');
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-20 h-16 bg-white/90 backdrop-blur-md border-b border-brand-border px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
      {/* Left: Mobile Menu + Breadcrumbs */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenMobile}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 rounded-xl text-brand-plum hover:bg-brand-light transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-1.5 text-sm min-w-0">
          <Link
            to="/dashboard"
            className="hidden sm:inline-flex items-center gap-1 text-brand-muted hover:text-brand-deep transition-colors"
          >
            <Home className="w-3.5 h-3.5" />
            <span className="text-xs font-medium">Workspace</span>
          </Link>
          <ChevronRight className="hidden sm:block w-3.5 h-3.5 text-brand-soft shrink-0" />
          <span className="font-bold text-brand-plum truncate text-sm sm:text-[15px]">
            {currentNav?.title || 'Dashboard'}
          </span>
        </div>
      </div>

      {/* Right: Active Resume Indicator, Search, Notifications, Help, Avatar */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Global Active Resume Pill */}
        <Link
          to="/resume-library"
          title={
            activeLibraryResume
              ? `Active Resume: ${activeLibraryResume.title} (v${activeLibraryResume.version || 1}) — click to manage`
              : 'No Active Resume yet — click to upload your CV'
          }
          className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-semibold border transition-all max-w-[200px] ${
            activeLibraryResume
              ? 'bg-brand-light/70 border-brand-soft text-brand-deep hover:bg-brand-light'
              : 'bg-white border-dashed border-brand-primary/60 text-brand-primary hover:bg-brand-blush'
          }`}
        >
          {activeLibraryResume ? (
            <>
              <FileText className="w-3.5 h-3.5 shrink-0 text-brand-primary" />
              <span className="truncate">{activeLibraryResume.title}</span>
              <span className="text-[10px] font-bold text-brand-deep/80 shrink-0">
                v{activeLibraryResume.version || 1}
              </span>
            </>
          ) : (
            <>
              <Upload className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Upload Resume</span>
            </>
          )}
        </Link>

        {/* Global Quick Search */}
        <div ref={searchRef} className="relative hidden md:block w-60 lg:w-72">
          <Search className="w-4 h-4 text-brand-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onFocus={() => setShowSearchResults(true)}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setShowSearchResults(true);
            }}
            placeholder="Jump to page or feature..."
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-brand-blush/80 border border-brand-border rounded-[11px] text-brand-text placeholder:text-brand-muted/80 focus:outline-none focus:ring-2 focus:ring-brand-soft focus:bg-white focus:border-brand-primary transition-all"
          />
          {showSearchResults && searchQuery.trim() && (
            <div className="absolute right-0 left-0 mt-1.5 bg-white border border-brand-border rounded-xl shadow-elevated overflow-hidden py-1.5 z-50">
              {searchMatches.length > 0 ? (
                searchMatches.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.to}
                      onClick={() => {
                        navigate(item.to);
                        setSearchQuery('');
                        setShowSearchResults(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-left text-xs font-medium text-brand-text hover:bg-brand-light hover:text-brand-deep transition-colors"
                    >
                      <Icon className="w-4 h-4 text-brand-primary" />
                      <span>{item.title}</span>
                    </button>
                  );
                })
              ) : (
                <div className="px-3 py-2 text-xs text-brand-muted">
                  No pages match &ldquo;{searchQuery}&rdquo;
                </div>
              )}
            </div>
          )}
        </div>

        {/* Notifications */}
        <div ref={notifRef} className="relative">
          <button
            onClick={() => setShowNotifications((v) => !v)}
            aria-label="Notifications"
            className="relative p-2 rounded-xl text-brand-muted hover:text-brand-deep hover:bg-brand-light/70 transition-colors"
          >
            <Bell className="w-[18px] h-[18px]" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-brand-primary ring-2 ring-white" />
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 max-w-[90vw] bg-white border border-brand-border rounded-2xl shadow-elevated overflow-hidden z-50">
              <div className="flex items-center justify-between px-4 py-3 border-b border-brand-border bg-brand-blush/50">
                <span className="text-sm font-bold text-brand-plum">
                  Notifications{' '}
                  {unreadCount > 0 && (
                    <span className="ml-1 text-[11px] font-semibold text-brand-primary">
                      ({unreadCount} new)
                    </span>
                  )}
                </span>
                {unreadCount > 0 && (
                  <button
                    onClick={markAllNotificationsRead}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-deep hover:text-brand-primary"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    Mark all read
                  </button>
                )}
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-brand-border/70">
                {notifications.length === 0 ? (
                  <div className="px-4 py-6 text-center text-xs text-brand-muted">
                    No notifications yet.
                  </div>
                ) : (
                  notifications.map((n) => (
                    <button
                      key={n.id}
                      onClick={() => {
                        markNotificationRead(n.id);
                        setShowNotifications(false);
                        navigate(n.route);
                      }}
                      className={`w-full text-left px-4 py-3 hover:bg-brand-blush/60 transition-colors flex gap-2.5 ${
                        !n.read ? 'bg-brand-light/30' : ''
                      }`}
                    >
                      <span
                        className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                          !n.read ? 'bg-brand-primary' : 'bg-brand-border'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-brand-plum">{n.title}</div>
                        <div className="text-[11px] text-brand-muted mt-0.5 leading-snug">
                          {n.description}
                        </div>
                        <div className="text-[10px] text-brand-muted/80 mt-1">{n.time}</div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Help Icon */}
        <Link
          to="/help"
          aria-label="Help and Support"
          className="p-2 rounded-xl text-brand-muted hover:text-brand-deep hover:bg-brand-light/70 transition-colors"
        >
          <HelpCircle className="w-[18px] h-[18px]" />
        </Link>

        {/* Profile Dropdown */}
        <div ref={profileRef} className="relative">
          <button
            onClick={() => setShowProfileMenu((v) => !v)}
            className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-full border border-brand-border hover:border-brand-soft bg-white hover:bg-brand-blush/60 transition-all"
          >
            <div className="w-7 h-7 rounded-full bg-pink-gradient text-white text-[11px] font-bold flex items-center justify-center shrink-0">
              {user.avatarInitials || 'U'}
            </div>
            <span className="hidden sm:inline text-xs font-semibold text-brand-plum max-w-[110px] truncate">
              {user.fullName.split(' ')[0]}
            </span>
          </button>

          {showProfileMenu && (
            <div className="absolute right-0 mt-2 w-56 bg-white border border-brand-border rounded-2xl shadow-elevated overflow-hidden z-50">
              <div className="px-4 py-3 border-b border-brand-border bg-brand-blush/50">
                <div className="text-xs font-bold text-brand-plum truncate">{user.fullName}</div>
                <div className="text-[11px] text-brand-muted truncate">{user.email}</div>
              </div>
              <div className="py-1.5">
                <button
                  onClick={() => {
                    setShowProfileMenu(false);
                    navigate('/profile');
                  }}
                  className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-brand-text hover:bg-brand-light/60 hover:text-brand-deep"
                >
                  <User className="w-4 h-4 text-brand-primary" />
                  My Profile
                </button>
                <button
                  onClick={() => {
                    setShowProfileMenu(false);
                    navigate('/settings');
                  }}
                  className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-brand-text hover:bg-brand-light/60 hover:text-brand-deep"
                >
                  <Settings className="w-4 h-4 text-brand-primary" />
                  Settings
                </button>
                <Link
                  to="/"
                  onClick={() => setShowProfileMenu(false)}
                  className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-brand-text hover:bg-brand-light/60 hover:text-brand-deep"
                >
                  <Home className="w-4 h-4 text-brand-primary" />
                  Back to Landing Page
                </Link>
              </div>
              <div className="border-t border-brand-border py-1.5">
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-brand-error hover:bg-[#FDECEF]"
                >
                  <LogOut className="w-4 h-4" />
                  Sign Out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
