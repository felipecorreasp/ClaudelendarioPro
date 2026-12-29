import { createContext } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import type { SyncReview, SyncStatus } from './useCloudSync';
import type { SyncChoice } from './syncDecision';
import type { GoogleCalendarConnection } from './useGoogleCalendarConnection';

export interface AuthContextValue {
  user: User | null;
  session: Session | null;
  googleCalendar: GoogleCalendarConnection;
  loading: boolean;
  authError: string;
  syncReview: SyncReview | null;
  resolvingSync: boolean;
  syncInitializing: boolean;
  syncStatus: SyncStatus;
  workspaceVersion: number;
  retrySync: () => void;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  requestSyncReview: (choice: SyncChoice) => void;
  cancelSyncReview: () => void;
  resolveSyncReview: (choice: SyncChoice) => Promise<void>;
  clearAuthError: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
