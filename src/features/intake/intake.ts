import { createHash, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { isValidCpf } from '../clients/validation';
import { INTAKE_NOTES_END, INTAKE_NOTES_START, mergeIntakeNotes } from './notes';

export { INTAKE_NOTES_END, INTAKE_NOTES_START, NOTES_MAX, hasIntakeNotes, mergeIntakeNotes } from './notes';

/**
 * Intake submissions from the patient form (psychologist-form).
 * The form posts the patient's own data; this module turns it into a `clients` row.
 */
const text = (max: number) => z.string().trim().max(max).optional().default('');

export const intakeMedicationSchema = z.object({
  name: text(200), dosage: text(200), frequency: text(200), doctor: text(200),
});

export const intakePayloadSchema = z.object({
  name: z.string().trim().min(2).max(160),
  rg: text(40),
  cpf: text(20),
  birthDate: text(10),
  phone: text(40),
  email: text(254),
  emergencyPhone: text(40),
  emergencyContact: text(160),
  address: text(500),
  profession: text(160),
  financialResponsibleName: text(160),
  financialResponsibleCpf: text(20),
  medications: z.array(intakeMedicationSchema).max(30).optional().default([]),
  submittedAt: z.string().datetime({ offset: true }).optional(),
});
export type IntakePayload = z.output<typeof intakePayloadSchema>;

const digits = (value: string) => value.replace(/\D/g, '');

/** Only a valid CPF is stored in (and matched on) the CPF column; anything else is kept in the notes. */
export function normalizeCpf(value: string) {
  const cpf = digits(value);
  return isValidCpf(cpf) ? cpf : null;
}

export function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value && date <= new Date() ? value : null;
}

function validEmail(value: string) {
  return value && z.email().safeParse(value).success ? value.toLowerCase() : null;
}

/** The part of the form that has no column of its own, as a delimited block inside the client notes. */
export function intakeNotesBlock(payload: IntakePayload, receivedAt = new Date()) {
  const date = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' }).format(receivedAt);
  const lines = [`${INTAKE_NOTES_START} recebida em ${date}`];
  if (payload.rg) lines.push(`RG: ${payload.rg}`);
  if (payload.cpf && !normalizeCpf(payload.cpf)) lines.push(`CPF informado (inválido): ${payload.cpf}`);
  if (payload.profession) lines.push(`Profissão: ${payload.profession}`);
  if (payload.financialResponsibleName || payload.financialResponsibleCpf) {
    lines.push(`Responsável financeiro: ${[payload.financialResponsibleName, payload.financialResponsibleCpf && `CPF ${payload.financialResponsibleCpf}`].filter(Boolean).join(', ')}`);
  }
  const medications = payload.medications.filter((med) => med.name);
  if (medications.length) {
    lines.push('Medicações:');
    for (const med of medications) lines.push(`- ${[med.name, med.dosage, med.frequency].filter(Boolean).join(', ')}${med.doctor ? ` (${med.doctor})` : ''}`);
  }
  lines.push(INTAKE_NOTES_END);
  return lines.join('\n');
}

type ExistingClient = { full_name: string; email: string | null; phone: string | null; birth_date: string | null; address: string | null; emergency_contact_name: string | null; emergency_contact_phone: string | null; notes: string | null };

/**
 * Columns to write. For a new client everything the form provides is used; for an existing client
 * the form's non-empty answers replace contact details, and the notes block is replaced in place.
 */
export function intakeClientRow(payload: IntakePayload, existing?: ExistingClient | null, receivedAt = new Date()) {
  const pick = (value: string | null | undefined, current: string | null | undefined) => (value ? value : current ?? null);
  return {
    full_name: payload.name.replace(/\s+/g, ' '),
    cpf: normalizeCpf(payload.cpf),
    email: pick(validEmail(payload.email), existing?.email),
    phone: pick(payload.phone, existing?.phone),
    birth_date: pick(validDate(payload.birthDate), existing?.birth_date),
    address: pick(payload.address, existing?.address),
    emergency_contact_name: pick(payload.emergencyContact, existing?.emergency_contact_name),
    emergency_contact_phone: pick(payload.emergencyPhone, existing?.emergency_contact_phone),
    notes: mergeIntakeNotes(existing?.notes, intakeNotesBlock(payload, receivedAt)),
  };
}

/** Constant-time comparison of the `Authorization: Bearer <secret>` header. */
export function isAuthorizedIntake(header: string | null, secret: string | undefined) {
  if (!secret || secret.length < 24 || !header?.startsWith('Bearer ')) return false;
  const hash = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(hash(header.slice(7).trim()), hash(secret));
}
