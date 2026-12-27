import { createContext } from 'react';
import type { Session, User } from '@supabase/supabase-js';

export interface AuthContextValue {
  user: User | null;
  session: Session | null;
  loading: boolean;
  authError: string;
  syncConflict: boolean;
  resolvingSync: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  resolveSyncConflict: (choice: 'cloud' | 'local') => Promise<void>;
  clearAuthError: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
