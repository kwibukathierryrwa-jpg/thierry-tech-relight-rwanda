import {useEffect, useState} from 'react';
import type {PublicBootstrapData, SessionUser, SiteLanguage} from './types.ts';
import {api, setAuthToken} from './lib/api.ts';
import {PublicHome} from './components/PublicHome.tsx';
import {CustomerLoginView} from './components/CustomerLoginView.tsx';
import {WorkspaceView} from './components/WorkspaceView.tsx';

export default function App() {
  const [lang, setLang] = useState<SiteLanguage>(() => {
    const saved = localStorage.getItem('thierrySiteLanguage');
    return saved === 'en' || saved === 'fr' ? saved : 'rw';
  });

  const [view, setView] = useState<'public' | 'login' | 'workspace'>('public');
  const [user, setUser] = useState<SessionUser | null>(null);
  const [publicData, setPublicData] = useState<PublicBootstrapData>({
    projects: [],
    reviews: [],
    adminProfilePhoto: '',
    waBusinessNumber: '250736303601',
    needsAdminSetup: false,
  });

  function handleChangeLang(next: SiteLanguage) {
    setLang(next);
    localStorage.setItem('thierrySiteLanguage', next);
    document.documentElement.lang = next;
  }

  async function refreshPublic() {
    try {
      const data = await api.getPublicBootstrap();
      setPublicData(data);
    } catch (err) {
      console.error('Failed to load public bootstrap:', err);
    }
  }

  useEffect(() => {
    document.documentElement.lang = lang;
    void refreshPublic();
  }, []);

  function handleAuthenticated(nextUser: SessionUser) {
    setUser(nextUser);
    setView('workspace');
    window.scrollTo(0, 0);
  }

  function handleLogout() {
    setAuthToken(null);
    setUser(null);
    setView('public');
    void refreshPublic();
    window.scrollTo(0, 0);
  }

  if (view === 'workspace' && user) {
    return (
      <WorkspaceView
        user={user}
        lang={lang}
        onChangeLang={handleChangeLang}
        onLogout={handleLogout}
      />
    );
  }

  if (view === 'login') {
    return (
      <CustomerLoginView
        lang={lang}
        onChangeLang={handleChangeLang}
        onBackHome={() => setView('public')}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  return (
    <PublicHome
      lang={lang}
      onChangeLang={handleChangeLang}
      publicData={publicData}
      onOpenLogin={() => setView('login')}
      onAuthenticated={handleAuthenticated}
      onRefreshPublic={refreshPublic}
    />
  );
}
