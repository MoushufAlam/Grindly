import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { api, ApiError, type Me } from '../../api/client';
import { drafts } from '../../shared/drafts';
import { ErrorBox, Loading, message } from '../../shared/ui';

interface Auth {
  me: Me | null;
  reload: () => Promise<void>;
  signOut: () => Promise<void>;
  forget: () => void;
}

const Context = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    setError('');
    try {
      setMe(await api.me());
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setMe(null);
      else setError(message(e));
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const forget = useCallback(() => {
    drafts.clearAll();
    setMe(null);
  }, []);

  const signOut = useCallback(async () => {
    await api.logout();
    forget();
  }, [forget]);

  if (!ready) return <main><Loading /></main>;
  if (error) return <main><ErrorBox error={error} onRetry={() => void reload()} /></main>;
  return <Context.Provider value={{ me, reload, signOut, forget }}>{children}</Context.Provider>;
}

export function useAuth(): Auth {
  const auth = useContext(Context);
  if (!auth) throw new Error('AuthProvider is missing');
  return auth;
}
