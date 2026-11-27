'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireAdminAction } from '@/lib/auth';
import { getRequestLocale } from '@/lib/request-locale';
import { createClientSchema } from './validation';
import type { ClientOption } from './types';

export async function searchClientsAction(input: unknown): Promise<ClientOption[]> {
  const query = z.string().trim().max(160).parse(input);
  const { supabase } = await requireAdminAction();
  const { data, error } = await supabase.from('clients')
    .select('id,full_name,phone,cpf,default_remote_price,default_onsite_price')
    .ilike('full_name', `%${query.replace(/[\\%_]/g, '\\$&')}%`).order('full_name').limit(20);
  if (error) throw new Error(error.message);
  return (data ?? []) as ClientOption[];
}

export async function saveClientAction(input: unknown) {
  const locale = await getRequestLocale();
  const data = createClientSchema(locale).parse(input);
  const { supabase } = await requireAdminAction();
  const row = {
    full_name: data.fullName.replace(/\s+/g, ' '), email: data.email || null,
    phone: data.phone || null, cpf: data.cpf || null, birth_date: data.birthDate || null,
    address: data.address || null, emergency_contact_name: data.emergencyContactName || null,
    emergency_contact_phone: data.emergencyContactPhone || null, notes: data.notes || null,
    default_remote_price: data.defaultRemotePrice ?? null, default_onsite_price: data.defaultOnsitePrice ?? null,
    birthday_month: data.birthdayMonth ?? null, birthday_day: data.birthdayDay ?? null,
    invoice_required: data.invoiceRequired, billing_day: data.billingDay ?? null,
    preferred_onsite_weekdays: [...new Set(data.preferredOnsiteWeekdays)],
  };
  const result = data.id
    ? await supabase.from('clients').update(row).eq('id', data.id).select('id').single()
    : await supabase.from('clients').insert(row).select('id').single();
  if (result.error) {
    if (result.error.code === '23505') throw new Error(locale === 'pt-BR' ? 'Já existe um cliente com este CPF.' : 'A client with this CPF already exists.');
    throw new Error(locale === 'pt-BR' ? 'Não foi possível salvar o cliente. Tente novamente.' : 'Could not save the client. Please try again.');
  }
  for (const path of ['/clients', '/calendar', '/appointments', '/reports', '/dashboard']) revalidatePath(path);
  return { id: result.data.id };
}
