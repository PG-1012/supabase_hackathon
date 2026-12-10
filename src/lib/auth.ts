import { supabase } from './supabase';

let pending: Promise<string> | null = null;

/** Returns the current user id, signing in anonymously the first time. */
export function ensureSession(): Promise<string> {
  if (!pending) {
    pending = (async () => {
      const { data } = await supabase.auth.getSession();
      if (data.session) return data.session.user.id;
      const { data: signedIn, error } = await supabase.auth.signInAnonymously();
      if (error || !signedIn.user) throw error ?? new Error('Anonymous sign-in failed');
      return signedIn.user.id;
    })().catch((err) => {
      pending = null;
      throw err;
    });
  }
  return pending;
}
