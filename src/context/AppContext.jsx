import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { backendApi } from '../services/apiService';

const AppContext = createContext(null);

const LEGACY_DEMO_STORAGE_KEY = 'ai_career_coach_state_v1';
const SETTINGS_STORAGE_KEY = 'arcc_ui_settings_v2';

const EMPTY_USER = {
  id: null,
  fullName: '',
  email: '',
  phone: '',
  location: '',
  headline: '',
  targetCareer: '',
  bio: '',
  education: '',
  skills: [],
  experience: [],
  linkedin: '',
  github: '',
  portfolioUrl: '',
  memberSince: '',
  avatarInitials: '',
};

const DEFAULT_SETTINGS = {
  emailAlerts: true,
  interviewReminders: true,
  weeklyDigest: true,
  aiTips: true,
  compactMode: false,
  accentTone: 'rose',
  profilePublic: false,
  showEmailOnPortfolio: false,
  shareAnalytics: false,
};

function loadUiSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function normalizeProfile(profile, fallbackUser = null) {
  const fullName = profile?.fullName || fallbackUser?.fullName || '';
  const email = profile?.email || fallbackUser?.email || '';
  const initials =
    profile?.avatarInitials ||
    fallbackUser?.avatarInitials ||
    fullName
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((s) => s[0].toUpperCase())
      .join('') ||
    'U';

  return {
    id: profile?.userId || fallbackUser?.id || null,
    fullName,
    email,
    phone: profile?.phone || '',
    location: profile?.location || '',
    headline: profile?.headline || '',
    targetCareer: profile?.targetCareer || '',
    bio: profile?.bio || '',
    education: profile?.education || '',
    skills: Array.isArray(profile?.skills) ? profile.skills : [],
    experience: Array.isArray(profile?.experience) ? profile.experience : [],
    linkedin: profile?.linkedin || '',
    github: profile?.github || '',
    portfolioUrl: profile?.portfolioUrl || '',
    memberSince: profile?.memberSince || fallbackUser?.createdAt || '',
    avatarInitials: initials,
  };
}

export function AppProvider({ children }) {
  const [user, setUser] = useState(EMPTY_USER);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authMode, setAuthMode] = useState('none'); // 'none' | 'backend'
  const [backendChecked, setBackendChecked] = useState(false);

  // Real backend-only user-scoped state (never pre-seeded with mock/demo records)
  const [resumes, setResumes] = useState([]);
  const [activeResumeId, setActiveResumeId] = useState(null);
  const [libraryResumes, setLibraryResumes] = useState([]);
  const [activeLibraryResume, setActiveLibraryResume] = useState(null);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [applications, setApplications] = useState([]);
  const [projects, setProjects] = useState([]);
  const [roadmapPhases, setRoadmapPhases] = useState([]);
  const [learningGapIds, setLearningGapIds] = useState([]);
  const [activities, setActivities] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [settings, setSettings] = useState(loadUiSettings);
  const [toasts, setToasts] = useState([]);

  // Clear legacy demo localStorage snapshot so previously cached sample data never resurfaces
  useEffect(() => {
    try {
      localStorage.removeItem(LEGACY_DEMO_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Persist only harmless UI display preferences locally
  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings]);

  const clearUserData = useCallback(() => {
    setUser(EMPTY_USER);
    setResumes([]);
    setActiveResumeId(null);
    setLibraryResumes([]);
    setActiveLibraryResume(null);
    setApplications([]);
    setProjects([]);
    setRoadmapPhases([]);
    setLearningGapIds([]);
    setActivities([]);
    setNotifications([]);
  }, []);

  const refreshResumeLibrary = useCallback(async () => {
    setLibraryLoading(true);
    try {
      const libRes = await backendApi.listLibrary();
      const items = Array.isArray(libRes?.resumes) ? libRes.resumes : [];
      const active = libRes?.activeResume || items.find((i) => i.isActive) || null;
      setLibraryResumes(items);
      setActiveLibraryResume(active);
      return { resumes: items, activeResume: active };
    } catch {
      return null;
    } finally {
      setLibraryLoading(false);
    }
  }, []);

  const activateLibraryResume = useCallback(
    async (id) => {
      const res = await backendApi.activateLibraryResume(id);
      if (res?.activeResume) {
        setActiveLibraryResume(res.activeResume);
        setLibraryResumes((prev) =>
          prev.map((item) => ({
            ...item,
            isActive: String(item.id) === String(res.activeResume.id),
          }))
        );
      }
      return res?.activeResume || null;
    },
    []
  );

  const hydrateUserWorkspace = useCallback(
    async (authUser) => {
      const [profRes] = await Promise.all([
        backendApi.getProfile(),
        refreshResumeLibrary(),
      ]);
      setUser(normalizeProfile(profRes?.profile, authUser));
    },
    [refreshResumeLibrary]
  );

  // Check active authenticated session cookie on app startup
  useEffect(() => {
    let active = true;
    async function hydrateSession() {
      try {
        const me = await backendApi.getMe();
        if (!active || !me?.user) return;
        const [prof, libRes] = await Promise.all([
          backendApi.getProfile(),
          backendApi.listLibrary().catch(() => null),
        ]);
        if (!active) return;
        setUser(normalizeProfile(prof?.profile, me.user));
        if (libRes) {
          const items = Array.isArray(libRes.resumes) ? libRes.resumes : [];
          setLibraryResumes(items);
          setActiveLibraryResume(libRes.activeResume || items.find((i) => i.isActive) || null);
        }
        setAuthMode('backend');
        setIsAuthenticated(true);
      } catch {
        if (!active) return;
        setAuthMode('none');
        setIsAuthenticated(false);
        clearUserData();
      } finally {
        if (active) setBackendChecked(true);
      }
    }
    hydrateSession();
    return () => {
      active = false;
    };
  }, [clearUserData]);

  const loginWithBackend = useCallback(
    async ({ email, password }) => {
      const res = await backendApi.login({ email, password });
      clearUserData();
      await hydrateUserWorkspace(res.user);
      setAuthMode('backend');
      setIsAuthenticated(true);
      return res;
    },
    [clearUserData, hydrateUserWorkspace]
  );

  const signupWithBackend = useCallback(
    async ({ fullName, email, password }) => {
      const res = await backendApi.signup({ fullName, email, password });
      clearUserData();
      setUser(normalizeProfile(null, res.user));
      setAuthMode('backend');
      setIsAuthenticated(true);
      return res;
    },
    [clearUserData]
  );

  const logoutWithBackend = useCallback(async () => {
    try {
      await backendApi.logout();
    } catch {
      // Ignore network error during logout cleanup
    } finally {
      clearUserData();
      setAuthMode('none');
      setIsAuthenticated(false);
    }
  }, [clearUserData]);

  const saveProfileToBackend = useCallback(
    async (profileData) => {
      const res = await backendApi.updateProfile(profileData);
      if (res?.profile) {
        setUser(normalizeProfile(res.profile));
      }
      return { synced: true, profile: res?.profile };
    },
    []
  );

  const addToast = useCallback((message, type = 'success') => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const logActivity = useCallback((type, title) => {
    setActivities((prev) => [
      { id: `act-${Date.now()}`, type, title, timestamp: 'Just now' },
      ...prev.slice(0, 11),
    ]);
  }, []);

  const markNotificationRead = useCallback((id) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const activeResume = resumes.find((r) => String(r.id) === String(activeResumeId)) || resumes[0] || null;

  const value = {
    user,
    setUser,
    isAuthenticated,
    authMode,
    backendChecked,
    loginWithBackend,
    signupWithBackend,
    logoutWithBackend,
    saveProfileToBackend,
    resumes,
    setResumes,
    activeResumeId,
    setActiveResumeId,
    activeResume,
    libraryResumes,
    activeLibraryResume,
    libraryLoading,
    refreshResumeLibrary,
    activateLibraryResume,
    applications,
    setApplications,
    projects,
    setProjects,
    roadmapPhases,
    setRoadmapPhases,
    learningGapIds,
    setLearningGapIds,
    activities,
    setActivities,
    logActivity,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    settings,
    setSettings,
    toasts,
    addToast,
    dismissToast,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
