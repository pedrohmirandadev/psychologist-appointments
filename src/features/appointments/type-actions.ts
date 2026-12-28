'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import type { ActionResult } from '@/lib/action-result';
import { requireAdminAction } from '@/lib/auth';
import { getRequestLocale } from '@/lib/request-locale';
import { appointmentTypeFormSchema, type AppointmentTypeValues } from './type-schema';

type Admin = Awaited<ReturnType<typeof requireAdminAction>>;
type QueryResult = { data: { id: string } | null; error: { code?: string; message: string } | null };

const idSchema = z.string().uuid();

/** Checks access, runs the query and confirms a row was affected (RLS refusals affect none, without an error). */
async function mutate(pt: boolean, query: (supabase: Admin['supabase']) => PromiseLike<QueryResult>): Promise<ActionResult> {
  let admin: Admin;
  try { admin = await requireAdminAction(); } catch {
    return { ok: false, error: pt ? 'Acesso restrito a administradores. Entre novamente.' : 'Administrators only. Sign in again.' };
  }
  const { data, error } = await query(admin.supabase);
  if (error) {
    // RESTRICT: appointment_requests must keep their service.
    if (error.code === '23503' || error.code === '23001') {
      return { ok: false, error: pt ? 'Há pedidos de clientes que usam este serviço, por isso ele não pode ser removido.' : 'Client requests use this service, so it cannot be removed.' };
    }
    console.error('appointment_types', error.code, error.message);
    return { ok: false, error: pt ? 'Não foi possível concluir. Tente novamente.' : 'Something went wrong. Try again.' };
  }
  if (!data) return { ok: false, error: pt ? 'Serviço não encontrado. Atualize a página e tente novamente.' : 'Service not found. Refresh the page and try again.' };
  // The app shell loads the services for the new-appointment dialog on every page.
  revalidatePath('/', 'layout');
  return { ok: true };
}

const toRow = (data: AppointmentTypeValues) => ({
  name: data.name, description: data.description || null, default_duration: data.defaultDuration,
  default_price: data.defaultPrice, color: data.color, is_remote: data.isRemote, is_default: data.isDefault,
});

const isPt = async () => (await getRequestLocale()) === 'pt-BR';
const invalid = (pt: boolean, message?: string): ActionResult => ({ ok: false, error: message ?? (pt ? 'Confira os dados do serviço.' : 'Check the service details.') });

export async function createServiceAction(input: unknown): Promise<ActionResult> {
  const pt = await isPt();
  const parsed = appointmentTypeFormSchema(pt).safeParse(input);
  if (!parsed.success) return invalid(pt, parsed.error.issues[0]?.message);
  return mutate(pt, (supabase) => supabase.from('appointment_types').insert(toRow(parsed.data)).select('id').maybeSingle());
}

export async function updateServiceAction(id: unknown, input: unknown): Promise<ActionResult> {
  const pt = await isPt();
  const target = idSchema.safeParse(id);
  if (!target.success) return invalid(pt);
  const parsed = appointmentTypeFormSchema(pt).safeParse(input);
  if (!parsed.success) return invalid(pt, parsed.error.issues[0]?.message);
  return mutate(pt, (supabase) => supabase.from('appointment_types').update(toRow(parsed.data)).eq('id', target.data).select('id').maybeSingle());
}

/** A database trigger clears the previous default in the same statement. */
export async function setDefaultServiceAction(id: unknown): Promise<ActionResult> {
  const pt = await isPt();
  const target = idSchema.safeParse(id);
  if (!target.success) return invalid(pt);
  return mutate(pt, (supabase) => supabase.from('appointment_types').update({ is_default: true }).eq('id', target.data).select('id').maybeSingle());
}

export async function deleteServiceAction(id: unknown): Promise<ActionResult> {
  const pt = await isPt();
  const target = idSchema.safeParse(id);
  if (!target.success) return invalid(pt);
  return mutate(pt, (supabase) => supabase.from('appointment_types').delete().eq('id', target.data).select('id').maybeSingle());
}
