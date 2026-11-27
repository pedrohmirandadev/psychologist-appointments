import type { User } from '@supabase/supabase-js';
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export type AppRole = 'admin' | 'client';

export function getAppRole(profile?: { role?: AppRole | null } | null, user?: User | null): AppRole {
  if (profile?.role) return profile.role;
  void user;
  return 'client';
}

export async function getCurrentProfile() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, profile: null };
  const { data: profile } = await supabase.from('profiles').select('id,full_name,phone,role').eq('id', user.id).maybeSingle();
  return { supabase, user, profile };
}

export async function requireAdminPage() {
  const context = await getCurrentProfile();
  if (!context.user) redirect('/login');
  if (context.profile?.role !== 'admin') redirect('/dashboard');
  return context;
}

export async function requireAdminAction() {
  const context = await getCurrentProfile();
  if (!context.user || context.profile?.role !== 'admin') throw new Error('Acesso restrito a administradores.');
  return context;
}
