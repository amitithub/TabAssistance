import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  BLUEPRINT_LIMITS,
  generateNoteId,
  RawNoteInput,
  sanitizeBoundedIds,
  sanitizeNoteInput,
} from '../lib/validation';
import { OsType, SupportNote, UserWorkspaceState } from '../types/tableau';

const LOCAL_WORKSPACE_KEY = 'tabops_atlas_workspace_v1';
const LOCAL_NOTES_KEY = 'tabops_atlas_notes_v1';

const DEFAULT_WORKSPACE: UserWorkspaceState = {
  osPreference: 'linux',
  themePreference: 'light',
  bookmarkedProcessIds: ['vizqlserver', 'pgsql', 'backgrounder'],
  completedChecklistIds: [],
};

function readLocalWorkspace(): UserWorkspaceState {
  try {
    const raw = window.localStorage.getItem(LOCAL_WORKSPACE_KEY);
    if (!raw) return DEFAULT_WORKSPACE;
    const parsed = JSON.parse(raw) as Partial<UserWorkspaceState>;
    return {
      osPreference: parsed.osPreference === 'windows' ? 'windows' : 'linux',
      themePreference: parsed.themePreference === 'dark' ? 'dark' : 'light',
      bookmarkedProcessIds: sanitizeBoundedIds(
        Array.isArray(parsed.bookmarkedProcessIds) ? parsed.bookmarkedProcessIds : DEFAULT_WORKSPACE.bookmarkedProcessIds,
        BLUEPRINT_LIMITS.MAX_BOOKMARKS,
        64,
      ),
      completedChecklistIds: sanitizeBoundedIds(
        Array.isArray(parsed.completedChecklistIds) ? parsed.completedChecklistIds : [],
        BLUEPRINT_LIMITS.MAX_CHECKLIST_ITEMS,
        96,
      ),
    };
  } catch {
    return DEFAULT_WORKSPACE;
  }
}

function readLocalNotes(): SupportNote[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_NOTES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SupportNote[]) : [];
  } catch {
    return [];
  }
}

function timestampToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

export interface WorkspaceContextValue {
  user: User | null;
  authReady: boolean;
  syncStatus: 'local' | 'syncing' | 'synced' | 'error';
  syncError: string | null;
  workspace: UserWorkspaceState;
  notes: SupportNote[];
  toastMessage: string | null;
  showToast: (msg: string) => void;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  setOsPreference: (os: OsType) => Promise<void>;
  toggleTheme: () => Promise<void>;
  toggleBookmark: (processId: string) => Promise<void>;
  toggleChecklistStep: (stepId: string) => Promise<void>;
  clearProcessChecklist: (stepIds: string[]) => Promise<void>;
  saveNote: (input: RawNoteInput, editingNoteId?: string) => Promise<{ ok: boolean; error?: string }>;
  deleteNote: (noteId: string) => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | undefined>(undefined);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [workspace, setWorkspace] = useState<UserWorkspaceState>(() => readLocalWorkspace());
  const [notes, setNotes] = useState<SupportNote[]>(() => readLocalNotes());
  const [syncStatus, setSyncStatus] = useState<'local' | 'syncing' | 'synced' | 'error'>('local');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const workspaceDocExistsRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2400);
  }, []);

  // Apply Tailwind v4 `.dark` class cleanly to documentElement
  useEffect(() => {
    const root = document.documentElement;
    if (workspace.themePreference === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [workspace.themePreference]);

  // Persist local fallback whenever state changes while signed out
  useEffect(() => {
    try {
      window.localStorage.setItem(LOCAL_WORKSPACE_KEY, JSON.stringify(workspace));
    } catch {
      // Ignore private-mode storage errors
    }
  }, [workspace]);

  useEffect(() => {
    if (!user) {
      try {
        window.localStorage.setItem(LOCAL_NOTES_KEY, JSON.stringify(notes));
      } catch {
        // Ignore private-mode storage errors
      }
    }
  }, [notes, user]);

  // Auth listener
  useEffect(() => {
    if (import.meta.env.MODE === 'test') {
      setAuthReady(true);
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        workspaceDocExistsRef.current = false;
        setSyncStatus('local');
        setSyncError(null);
        setWorkspace(readLocalWorkspace());
        setNotes(readLocalNotes());
      }
    });
    return unsubscribe;
  }, []);

  // Live Firestore subscriptions when signed in
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid || import.meta.env.MODE === 'test') return;

    setSyncStatus('syncing');
    setSyncError(null);

    const workspacePath = `userWorkspaces/${uid}`;
    const workspaceRef = doc(db, 'userWorkspaces', uid);
    const unsubWorkspace = onSnapshot(
      workspaceRef,
      (snap) => {
        if (snap.exists()) {
          workspaceDocExistsRef.current = true;
          const d = snap.data();
          setWorkspace({
            osPreference: d.osPreference === 'windows' ? 'windows' : 'linux',
            themePreference: d.themePreference === 'dark' ? 'dark' : 'light',
            bookmarkedProcessIds: sanitizeBoundedIds(
              Array.isArray(d.bookmarkedProcessIds) ? d.bookmarkedProcessIds : [],
              BLUEPRINT_LIMITS.MAX_BOOKMARKS,
              64,
            ),
            completedChecklistIds: sanitizeBoundedIds(
              Array.isArray(d.completedChecklistIds) ? d.completedChecklistIds : [],
              BLUEPRINT_LIMITS.MAX_CHECKLIST_ITEMS,
              96,
            ),
          });
        } else {
          workspaceDocExistsRef.current = false;
        }
        setSyncStatus('synced');
      },
      (error) => {
        setSyncStatus('error');
        setSyncError('Cloud sync paused due to permissions or network issue.');
        try {
          handleFirestoreError(error, OperationType.GET, workspacePath);
        } catch {
          // Logged via handleFirestoreError; surface gracefully in UI banner
        }
      },
    );

    const notesPath = 'supportNotes';
    const notesQuery = query(
      collection(db, notesPath),
      where('ownerId', '==', uid),
      limit(50),
    );
    const unsubNotes = onSnapshot(
      notesQuery,
      (snap) => {
        const loaded: SupportNote[] = snap.docs
          .map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              ownerId: String(d.ownerId ?? uid),
              title: String(d.title ?? ''),
              body: String(d.body ?? ''),
              targetType: (d.targetType as SupportNote['targetType']) ?? 'general',
              targetId: String(d.targetId ?? 'general'),
              environment: (d.environment as SupportNote['environment']) ?? 'all',
              createdAtMs: timestampToMs(d.createdAt),
              updatedAtMs: timestampToMs(d.updatedAt),
            };
          })
          .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
        setNotes(loaded);
        setSyncStatus('synced');
      },
      (error) => {
        setSyncStatus('error');
        setSyncError('Unable to load cloud notes.');
        try {
          handleFirestoreError(error, OperationType.LIST, notesPath);
        } catch {
          // Logged via handleFirestoreError
        }
      },
    );

    return () => {
      unsubWorkspace();
      unsubNotes();
    };
  }, [authReady, uid]);

  const persistWorkspacePatch = useCallback(
    async (
      nextState: UserWorkspaceState,
      patch: Partial<Pick<UserWorkspaceState, 'osPreference' | 'themePreference' | 'bookmarkedProcessIds' | 'completedChecklistIds'>>,
    ) => {
      setWorkspace(nextState);
      if (!uid || import.meta.env.MODE === 'test') return;

      const workspacePath = `userWorkspaces/${uid}`;
      const workspaceRef = doc(db, 'userWorkspaces', uid);
      try {
        if (!workspaceDocExistsRef.current) {
          await setDoc(workspaceRef, {
            ownerId: uid,
            osPreference: nextState.osPreference,
            themePreference: nextState.themePreference,
            bookmarkedProcessIds: nextState.bookmarkedProcessIds,
            completedChecklistIds: nextState.completedChecklistIds,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          workspaceDocExistsRef.current = true;
        } else {
          await updateDoc(workspaceRef, {
            ...patch,
            updatedAt: serverTimestamp(),
          });
        }
        setSyncStatus('synced');
        setSyncError(null);
      } catch (error) {
        setSyncStatus('error');
        setSyncError('Failed to sync workspace update.');
        handleFirestoreError(
          error,
          workspaceDocExistsRef.current ? OperationType.UPDATE : OperationType.CREATE,
          workspacePath,
        );
      }
    },
    [uid],
  );

  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Signed in — cloud sync active across desktop and mobile');
    } catch (error) {
      console.error('Google Sign-In failed:', error);
      showToast('Sign-in was cancelled or blocked by popup settings');
    }
  }, [showToast]);

  const signOutUser = useCallback(async () => {
    try {
      await signOut(auth);
      showToast('Signed out — switched to local browser storage');
    } catch (error) {
      console.error('Sign-out failed:', error);
    }
  }, [showToast]);

  const setOsPreference = useCallback(
    async (osPreference: OsType) => {
      if (workspace.osPreference === osPreference) return;
      const next = { ...workspace, osPreference };
      try {
        await persistWorkspacePatch(next, { osPreference });
      } catch {
        // Error surfaced in syncError
      }
    },
    [workspace, persistWorkspacePatch],
  );

  const toggleTheme = useCallback(async () => {
    const themePreference: 'light' | 'dark' = workspace.themePreference === 'light' ? 'dark' : 'light';
    const next: UserWorkspaceState = { ...workspace, themePreference };
    try {
      await persistWorkspacePatch(next, { themePreference });
    } catch {
      // Error surfaced in syncError
    }
  }, [workspace, persistWorkspacePatch]);

  const toggleBookmark = useCallback(
    async (processId: string) => {
      const exists = workspace.bookmarkedProcessIds.includes(processId);
      const rawNext = exists
        ? workspace.bookmarkedProcessIds.filter((id) => id !== processId)
        : [processId, ...workspace.bookmarkedProcessIds];
      const bookmarkedProcessIds = sanitizeBoundedIds(rawNext, BLUEPRINT_LIMITS.MAX_BOOKMARKS, 64);
      const next = { ...workspace, bookmarkedProcessIds };
      showToast(exists ? 'Removed from bookmarks' : 'Bookmarked for quick access');
      try {
        await persistWorkspacePatch(next, { bookmarkedProcessIds });
      } catch {
        // Error surfaced in syncError
      }
    },
    [workspace, persistWorkspacePatch, showToast],
  );

  const toggleChecklistStep = useCallback(
    async (stepId: string) => {
      const exists = workspace.completedChecklistIds.includes(stepId);
      const rawNext = exists
        ? workspace.completedChecklistIds.filter((id) => id !== stepId)
        : [...workspace.completedChecklistIds, stepId];
      const completedChecklistIds = sanitizeBoundedIds(
        rawNext,
        BLUEPRINT_LIMITS.MAX_CHECKLIST_ITEMS,
        96,
      );
      const next = { ...workspace, completedChecklistIds };
      try {
        await persistWorkspacePatch(next, { completedChecklistIds });
      } catch {
        // Error surfaced in syncError
      }
    },
    [workspace, persistWorkspacePatch],
  );

  const clearProcessChecklist = useCallback(
    async (stepIds: string[]) => {
      const toClear = new Set(stepIds);
      const completedChecklistIds = workspace.completedChecklistIds.filter((id) => !toClear.has(id));
      const next = { ...workspace, completedChecklistIds };
      showToast('Reset triage checklist');
      try {
        await persistWorkspacePatch(next, { completedChecklistIds });
      } catch {
        // Error surfaced in syncError
      }
    },
    [workspace, persistWorkspacePatch, showToast],
  );

  const saveNote = useCallback(
    async (input: RawNoteInput, editingNoteId?: string): Promise<{ ok: boolean; error?: string }> => {
      const checked = sanitizeNoteInput(input);
      if (!checked.valid || !checked.data) {
        return { ok: false, error: checked.error };
      }
      const clean = checked.data;
      const now = Date.now();

      if (!uid || import.meta.env.MODE === 'test') {
        if (editingNoteId) {
          setNotes((prev) =>
            prev.map((n) =>
              n.id === editingNoteId
                ? { ...n, ...clean, updatedAtMs: now }
                : n,
            ),
          );
          showToast('Note updated locally');
        } else {
          const newNote: SupportNote = {
            id: generateNoteId(),
            ownerId: 'local',
            ...clean,
            createdAtMs: now,
            updatedAtMs: now,
          };
          setNotes((prev) => [newNote, ...prev]);
          showToast('Note saved locally');
        }
        return { ok: true };
      }

      const noteId = editingNoteId ?? generateNoteId();
      const notePath = `supportNotes/${noteId}`;
      const noteRef = doc(db, 'supportNotes', noteId);

      try {
        if (editingNoteId) {
          await updateDoc(noteRef, {
            title: clean.title,
            body: clean.body,
            targetType: clean.targetType,
            targetId: clean.targetId,
            environment: clean.environment,
            updatedAt: serverTimestamp(),
          });
          showToast('Note updated and synced');
        } else {
          await setDoc(noteRef, {
            ownerId: uid,
            title: clean.title,
            body: clean.body,
            targetType: clean.targetType,
            targetId: clean.targetId,
            environment: clean.environment,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          showToast('Note saved and synced across devices');
        }
        return { ok: true };
      } catch (error) {
        setSyncStatus('error');
        setSyncError('Failed to save note to cloud.');
        try {
          handleFirestoreError(
            error,
            editingNoteId ? OperationType.UPDATE : OperationType.CREATE,
            notePath,
          );
        } catch {
          // Handled cleanly
        }
        return { ok: false, error: 'Failed to save note to Firestore.' };
      }
    },
    [uid, showToast],
  );

  const deleteNote = useCallback(
    async (noteId: string) => {
      if (!uid || import.meta.env.MODE === 'test') {
        setNotes((prev) => prev.filter((n) => n.id !== noteId));
        showToast('Note deleted');
        return;
      }

      const notePath = `supportNotes/${noteId}`;
      try {
        await deleteDoc(doc(db, 'supportNotes', noteId));
        showToast('Note deleted across devices');
      } catch (error) {
        setSyncStatus('error');
        setSyncError('Unable to delete note.');
        try {
          handleFirestoreError(error, OperationType.DELETE, notePath);
        } catch {
          // Handled cleanly
        }
      }
    },
    [uid, showToast],
  );

  return (
    <WorkspaceContext.Provider
      value={{
        user,
        authReady,
        syncStatus,
        syncError,
        workspace,
        notes,
        toastMessage,
        showToast,
        signInWithGoogle,
        signOutUser,
        setOsPreference,
        toggleTheme,
        toggleBookmark,
        toggleChecklistStep,
        clearProcessChecklist,
        saveNote,
        deleteNote,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be used inside WorkspaceProvider');
  }
  return ctx;
}
