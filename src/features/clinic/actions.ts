'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { requireAdminAction } from '@/lib/auth';
import { getRequestLocale } from '@/lib/request-locale';
import { birthdaySchema, onsiteSchema, dateSchema, receiptSchema } from './validation';

function refresh() { for (const path of ['/dashboard', '/availability', '/birthdays', '/billing', '/reports']) revalidatePath(path); }

export async function getOnsiteDaysAction(input: unknown): Promise<{ id: string; start_time: string; end_time: string; location: string }[]> {
  const { supabase } = await requireAdminAction();
  const date = dateSchema.parse(input);
  const { data, error } = await supabase.from('onsite_days').select('id,start_time,end_time,location').eq('date', date).order('start_time');
  if (error) throw new Error('Could not load on-site days.');
  return data ?? [];
}

export async function saveBirthdayAction(input: unknown) {
  const { supabase } = await requireAdminAction();
  const data = birthdaySchema.parse(input);
  const row = { name: data.name, month: data.month, day: data.day, notes: data.notes || null };
  const result = data.id ? await supabase.from('birthday_reminders').update(row).eq('id', data.id).select('id').single() : await supabase.from('birthday_reminders').insert(row).select('id').single();
  if (result.error) throw new Error(result.error.message);
  refresh();
}

export async function saveOnsiteDayAction(input: unknown) {
  const { supabase } = await requireAdminAction();
  const data = onsiteSchema.parse(input);
  const row = { date: data.date, start_time: data.startTime, end_time: data.endTime, location: data.location, notes: data.notes || null };
  const result = data.id ? await supabase.from('onsite_days').update(row).eq('id', data.id).select('id').single() : await supabase.from('onsite_days').insert(row).select('id').single();
  if (result.error) throw new Error(result.error.message);
  refresh();
}

export async function deleteClinicItemAction(input: unknown) {
  const { supabase } = await requireAdminAction();
  const data = z.object({ id: z.string().uuid(), kind: z.enum(['birthday', 'onsite']) }).parse(input);
  const { error } = await supabase.from(data.kind === 'birthday' ? 'birthday_reminders' : 'onsite_days').delete().eq('id', data.id);
  if (error) throw new Error(error.message);
  refresh();
}

export async function createClosingAction(input: unknown) {
  const { supabase } = await requireAdminAction();
  const pt = (await getRequestLocale()) === 'pt-BR';
  const data = z.object({ clientId: z.string().uuid(), period: dateSchema.refine((value) => value.endsWith('-01')) }).parse(input);
  const { error, data: id } = await supabase.rpc('create_client_closing', { customer_id: data.clientId, month_start: data.period });
  if (error) {
    if (error.message.includes('UNCONFIRMED_PRICES')) throw new Error(pt ? 'Confirme os valores dos atendimentos antes do fechamento.' : 'Confirm session prices before closing.');
    if (error.message.includes('NO_BILLABLE_SESSIONS')) throw new Error(pt ? 'Não há sessões aprovadas ou concluídas neste mês. Revise o status na agenda importada.' : 'No approved or completed sessions this month. Review the imported schedule.');
    throw new Error(pt ? 'Não foi possível gerar o fechamento.' : 'Could not create the closing.');
  }
  refresh();
  return { id };
}

export async function saveReceiptAction(input: unknown) {
  const { supabase } = await requireAdminAction();
  const pt = (await getRequestLocale()) === 'pt-BR';
  const data = receiptSchema.parse(input);
  const { error } = await supabase.rpc('update_client_closing', { closing_id: data.id, receipt: {
    paid_amount: data.paidAmount, paid_at: data.paidAt, bank: data.bank, invoice_number: data.invoiceNumber, notes: data.notes,
  } });
  if (error) throw new Error(pt ? 'Confira o valor recebido (não pode ultrapassar o total) e a data do pagamento.' : 'Check the payment date and amount (it cannot exceed the total).');
  refresh();
}
