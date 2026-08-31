import type { AuthUser } from '@/lib/store';
import { isSupabaseConfigured, requireSupabase } from '@/lib/supabase';
import type { Profile, Role, User } from '@/types';
import {
  createUser,
  db,
  delay,
  findByEmail,
  publicUser,
  setSession,
  tokenOwnerId,
  verifyPassword,
} from '@/lib/store';
import { uid as genUid } from '@/lib/store';

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  country: string;
  marketingConsent?: boolean;
}

export class AuthError extends Error {}

function profileToAuthUser(profile: Profile, token: string, email: string): AuthUser {
  return {
    id: profile.id,
    name: profile.name,
    email,
    country: profile.country,
    role: profile.role,
    disabled: profile.disabled,
    createdAt: profile.createdAt,
    token,
  };
}

async function profileFor(userId: string): Promise<Profile> {
  const sb = requireSupabase();
  const { data, error } = await sb.from('profiles').select('*').eq('id', userId).maybeSingle();
  if (error || !data) throw new AuthError('Unable to load your account profile.');
  return data as unknown as Profile;
}

export async function login(input: LoginInput): Promise<AuthUser> {
  if (isSupabaseConfigured()) {
    const sb = requireSupabase();
    const { data, error } = await sb.auth.signInWithPassword({
      email: input.email.trim().toLowerCase(),
      password: input.password,
    });
    if (error) {
      throw new AuthError(
        error.message === 'Invalid login credentials'
          ? 'Incorrect email or password.'
          : error.message,
      );
    }
    const session = data.session;
    const user = data.user;
    if (!session || !user) throw new AuthError('Sign in did not complete. Try again.');
    const profile = await profileFor(user.id);
    if (profile.disabled) throw new AuthError('This account has been disabled.');
    return profileToAuthUser(profile, session.access_token, user.email ?? input.email);
  }

  await delay(380);
  const user = findByEmail(input.email);
  if (!user) throw new AuthError('No account found with that email.');
  if (user.disabled) throw new AuthError('This account has been disabled.');
  if (!verifyPassword(user, input.password)) throw new AuthError('Incorrect password.');
  const token = `uid:${user.id}`;
  setSession({ userId: user.id, token });
  return publicUser(user, token);
}

export async function register(input: RegisterInput): Promise<AuthUser> {
  if (isSupabaseConfigured()) {
    const sb = requireSupabase();
    const email = input.email.trim().toLowerCase();
    const { data, error } = await sb.auth.signUp({
      email,
      password: input.password,
      options: {
        data: {
          name: input.name.trim(),
          country: input.country,
          marketing_consent: Boolean(input.marketingConsent),
        },
      },
    });
    if (error) throw new AuthError(error.message);
    if (!data.user) throw new AuthError('Sign up did not complete. Try again.');

    // If email confirmation produced no session, sign in directly (works when
    // "Confirm email" is off in Supabase settings).
    let token = data.session?.access_token ?? '';
    if (!token) {
      const { data: s, error: se } = await sb.auth.signInWithPassword({ email, password: input.password });
      if (se || !s.session) throw new AuthError('Account created. Check your inbox to confirm your email.');
      token = s.session.access_token;
    }
    const profile = await profileFor(data.user.id);
    return profileToAuthUser(profile, token, email);
  }

  await delay(420);
  const email = input.email.trim().toLowerCase();
  if (findByEmail(email)) throw new AuthError('An account with that email already exists.');
  if (input.password.length < 6) throw new AuthError('Password must be at least 6 characters.');
  const user = createUser({ ...input, email, country: input.country });
  const token = `uid:${user.id}`;
  setSession({ userId: user.id, token });
  return publicUser(user, token);
}

export async function logout(): Promise<void> {
  if (isSupabaseConfigured()) {
    await requireSupabase().auth.signOut();
    return;
  }
  await delay(80);
  setSession(null);
}

/** Load the current signed-in user from an existing Supabase session. */
export async function currentUser(): Promise<AuthUser | null> {
  if (isSupabaseConfigured()) {
    const sb = requireSupabase();
    const { data } = await sb.auth.getUser();
    if (!data.user) return null;
    try {
      const profile = await profileFor(data.user.id);
      if (profile.disabled) return null;
      const session = await sb.auth.getSession();
      return profileToAuthUser(profile, session.data.session?.access_token ?? '', data.user.email ?? '');
    } catch {
      return null;
    }
  }
  const id = tokenOwnerId();
  if (!id) return null;
  const record = db.read<User>('users').find((u) => u.id === id);
  if (!record || record.disabled) return null;
  return publicUser(record, `uid:${id}`);
}

export function forgotPassword(email: string): Promise<void> {
  if (isSupabaseConfigured()) {
    return requireSupabase()
      .auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/forgot-password`,
      })
      .then(({ error }) => {
        if (error) throw new AuthError(error.message);
      });
  }
  // Demo flow acknowledgement to avoid leaking accounts.
  return delay(420).then(() => undefined);
}

export function currentUserFromSession(): { userId: string } | null {
  const id = tokenOwnerId();
  return id ? { userId: id } : null;
}

export interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  country: string;
  role: Role;
  disabled: boolean;
  createdAt: string;
}

async function mapProfileRow(r: Record<string, unknown>, email: string): Promise<AdminUserRow | null> {
  const p = r as unknown as Partial<Profile>;
  if (!p.id || !email) return null;
  return {
    id: String(p.id),
    name: String(p.name ?? ''),
    email,
    country: String(p.country ?? ''),
    role: (p.role as Role) ?? 'USER',
    disabled: Boolean(p.disabled),
    createdAt: String(p.createdAt ?? ''),
  };
}

/** Admin: list all reader/author profiles (Supabase profiles + auth emails). */
export async function listUserProfiles(): Promise<AdminUserRow[]> {
  if (isSupabaseConfigured()) {
    const sb = requireSupabase();
    try {
      const { data, error } = await sb.rpc('admin_list_users');
      if (!error && Array.isArray(data)) {
        return (data as Record<string, unknown>[]).map((r) => ({
          id: String(r.id),
          name: String(r.name ?? ''),
          email: String(r.email ?? ''),
          country: String(r.country ?? ''),
          role: (r.role as Role) ?? 'USER',
          disabled: Boolean(r.disabled),
          createdAt: String(r.created_at ?? ''),
        }));
      }
    } catch {
      // fall through to profiles listing
    }
    const { data, error } = await sb.from('profiles').select('*').order('created_at', { ascending: false });
    if (error) throw error;
    const rows: AdminUserRow[] = [];
    for (const prof of (data ?? []) as Record<string, unknown>[]) {
      const row = await mapProfileRow(prof, '');
      if (row) rows.push(row);
    }
    return rows;
  }
  await delay(250);
  return db
    .read<User>('users')
    .filter((u) => u.role === 'USER' || u.role === 'AUTHOR')
    .map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      country: u.country,
      role: u.role,
      disabled: u.disabled,
      createdAt: u.createdAt,
    }));
}

/** Admin: enable/disable a user account. */
export async function setProfileDisabled(userId: string, disabled: boolean): Promise<void> {
  if (isSupabaseConfigured()) {
    const { error } = await requireSupabase()
      .from('profiles')
      .update({ disabled })
      .eq('id', userId);
    if (error) throw error;
    return;
  }
  await delay(150);
  const users = db.read<User>('users');
  const idx = users.findIndex((u) => u.id === userId);
  if (idx >= 0) {
    users[idx] = { ...users[idx], disabled };
    db.write('users', users);
  }
}

/** Admin: update a user's role. */
export async function updateProfileRole(userId: string, role: Role): Promise<void> {
  if (isSupabaseConfigured()) {
    const { error } = await requireSupabase()
      .from('profiles')
      .update({ role })
      .eq('id', userId);
    if (error) throw error;
    return;
  }
  await delay(150);
  const users = db.read<User>('users');
  const idx = users.findIndex((u) => u.id === userId);
  if (idx >= 0) {
    users[idx] = { ...users[idx], role };
    db.write('users', users);
  }
}

export { genUid };