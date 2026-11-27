import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { CategoryId, ToastMessage, ToastType } from '../types/tools';
import { getToolById } from '../data/toolsCatalog';

interface AppContextValue {
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  activeToolId: string | null;
  activeCategory: CategoryId | 'all';
  setActiveCategory: (cat: CategoryId | 'all') => void;
  openTool: (toolId: string) => void;
  closeTool: () => void;
  favorites: string[];
  toggleFavorite: (toolId: string) => void;
  isFavorite: (toolId: string) => boolean;
  recentTools: string[];
  toasts: ToastMessage[];
  notify: (message: string, type?: ToastType) => void;
  dismissToast: (id: string) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

const FAVORITES_KEY = 'saeed_shah_tools_favorites_v1';
const RECENT_KEY = 'saeed_shah_tools_recent_v1';
const THEME_KEY = 'saeed_shah_tools_theme_v1';

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const [activeToolId, setActiveToolId] = useState<string | null>(() => {
    const hash = window.location.hash.replace('#', '');
    if (hash.startsWith('tool/')) {
      const id = hash.slice(5);
      if (getToolById(id)) return id;
    }
    return null;
  });

  const [activeCategory, setActiveCategory] = useState<CategoryId | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(FAVORITES_KEY);
      return raw ? JSON.parse(raw) : ['qr-url', 'pdf-merge', 'img-compress', 'wa-direct-chat'];
    } catch {
      return [];
    }
  });

  const [recentTools, setRecentTools] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(RECENT_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Ignore storage quota errors
    }
  }, [theme]);

  useEffect(() => {
    const onHashChange = () => {
      const hash = window.location.hash.replace('#', '');
      if (hash.startsWith('tool/')) {
        const id = hash.slice(5);
        if (getToolById(id)) {
          setActiveToolId(id);
          return;
        }
      }
      if (!hash || hash === 'home' || hash === 'tools' || hash === 'about' || hash === 'contact') {
        setActiveToolId(null);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (message: string, type: ToastType = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
      setTimeout(() => {
        dismissToast(id);
      }, 3600);
    },
    [dismissToast]
  );

  const openTool = useCallback((toolId: string) => {
    if (!getToolById(toolId)) return;
    setActiveToolId(toolId);
    window.location.hash = `tool/${toolId}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setRecentTools((prev) => {
      const updated = [toolId, ...prev.filter((id) => id !== toolId)].slice(0, 8);
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(updated));
      } catch {
        // Ignore storage error
      }
      return updated;
    });
  }, []);

  const closeTool = useCallback(() => {
    setActiveToolId(null);
    if (window.location.hash.startsWith('#tool/')) {
      history.replaceState(null, '', '#tools');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const toggleFavorite = useCallback(
    (toolId: string) => {
      setFavorites((prev) => {
        const exists = prev.includes(toolId);
        const next = exists ? prev.filter((id) => id !== toolId) : [toolId, ...prev];
        try {
          localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
        } catch {
          // Ignore
        }
        notify(exists ? 'Removed from favorites' : 'Added to favorites', 'info');
        return next;
      });
    },
    [notify]
  );

  const isFavorite = useCallback(
    (toolId: string) => favorites.includes(toolId),
    [favorites]
  );

  return (
    <AppContext.Provider
      value={{
        theme,
        toggleTheme,
        activeToolId,
        activeCategory,
        setActiveCategory,
        openTool,
        closeTool,
        favorites,
        toggleFavorite,
        isFavorite,
        recentTools,
        toasts,
        notify,
        dismissToast,
        searchQuery,
        setSearchQuery,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
