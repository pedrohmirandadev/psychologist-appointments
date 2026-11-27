import { describe, expect, it } from 'vitest';
import { INTAKE_NOTES_END, INTAKE_NOTES_START, hasIntakeNotes, intakeClientRow, intakeNotesBlock, intakePayloadSchema, isAuthorizedIntake, mergeIntakeNotes, normalizeCpf } from '@/features/intake/intake';

const form = {
  name: '  Maria   da Silva ', rg: '12.345.678-9', cpf: '529.982.247-25', birthDate: '1990-03-14',
  phone: '(11) 98888-7777', email: 'Maria@Exemplo.test', emergencyPhone: '(11) 97777-6666', emergencyContact: 'João da Silva',
  address: 'Rua A, 10, São Paulo', profession: 'Professora', financialResponsibleName: '', financialResponsibleCpf: '',
  medications: [{ name: 'Sertralina', dosage: '50 mg', frequency: '1x ao dia', doctor: 'Paula' }, { name: '', dosage: '', frequency: '', doctor: '' }],
  pdfBase64: 'ignored',
};
const receivedAt = new Date('2026-11-27T15:30:00Z');
const payload = intakePayloadSchema.parse(form);

describe('intake payload', () => {
  it('accepts the form as sent and ignores extra fields like the PDF', () => {
    expect(payload.name).toBe('Maria   da Silva');
    expect('pdfBase64' in payload).toBe(false);
  });

  it('requires a name and caps oversized input', () => {
    expect(intakePayloadSchema.safeParse({ ...form, name: ' ' }).success).toBe(false);
    expect(intakePayloadSchema.safeParse({ ...form, address: 'x'.repeat(501) }).success).toBe(false);
    expect(intakePayloadSchema.safeParse({ ...form, medications: Array.from({ length: 31 }, () => form.medications[0]) }).success).toBe(false);
  });

  it('keeps optional fields optional', () => {
    expect(intakePayloadSchema.safeParse({ name: 'Maria' }).success).toBe(true);
  });
});

describe('normalizeCpf', () => {
  it('returns digits only for a valid CPF and null otherwise', () => {
    expect(normalizeCpf('529.982.247-25')).toBe('52998224725');
    expect(normalizeCpf('111.111.111-11')).toBeNull();
    expect(normalizeCpf('')).toBeNull();
  });
});

describe('intakeClientRow', () => {
  it('maps a new submission onto client columns', () => {
    const row = intakeClientRow(payload, null, receivedAt);
    expect(row).toMatchObject({
      full_name: 'Maria da Silva', cpf: '52998224725', email: 'maria@exemplo.test', phone: '(11) 98888-7777',
      birth_date: '1990-03-14', address: 'Rua A, 10, São Paulo', emergency_contact_name: 'João da Silva', emergency_contact_phone: '(11) 97777-6666',
    });
    expect(row.notes).toContain('RG: 12.345.678-9');
    expect(row.notes).toContain('Profissão: Professora');
    expect(row.notes).toContain('- Sertralina, 50 mg, 1x ao dia (Paula)');
    expect(row.notes).not.toContain('Responsável financeiro');
  });

  it('drops invalid email, CPF and dates instead of storing bad data', () => {
    const row = intakeClientRow(intakePayloadSchema.parse({ ...form, email: 'not-an-email', cpf: '123.456.789-00', birthDate: '2999-01-01' }), null, receivedAt);
    expect(row.email).toBeNull();
    expect(row.cpf).toBeNull();
    expect(row.birth_date).toBeNull();
    expect(row.notes).toContain('CPF informado (inválido): 123.456.789-00');
  });

  it('keeps existing details when the new submission leaves them blank, and preserves the clinic’s notes', () => {
    const existing = { full_name: 'Maria', email: 'antigo@exemplo.test', phone: '1111', birth_date: '1990-03-14', address: 'Rua B', emergency_contact_name: null, emergency_contact_phone: null, notes: 'Prefere horários à tarde.' };
    const row = intakeClientRow(intakePayloadSchema.parse({ name: 'Maria da Silva', phone: '(11) 2222-3333' }), existing, receivedAt);
    expect(row.email).toBe('antigo@exemplo.test');
    expect(row.phone).toBe('(11) 2222-3333');
    expect(row.address).toBe('Rua B');
    expect(row.notes.startsWith('Prefere horários à tarde.')).toBe(true);
  });
});

describe('intake notes', () => {
  const block = intakeNotesBlock(payload, receivedAt);

  it('is delimited, dated in São Paulo time and detectable', () => {
    expect(block.startsWith(`${INTAKE_NOTES_START} recebida em 27/11/2026, 12:30`)).toBe(true);
    expect(block.endsWith(INTAKE_NOTES_END)).toBe(true);
    expect(hasIntakeNotes(block)).toBe(true);
    expect(hasIntakeNotes('Anotação da clínica')).toBe(false);
  });

  it('replaces a previous form block instead of piling them up', () => {
    const first = mergeIntakeNotes('Observação da clínica.', block);
    const second = mergeIntakeNotes(first, block.replace('Professora', 'Engenheira'));
    expect(second.match(/\[Ficha do formulário\]/g)).toHaveLength(1);
    expect(second).toContain('Engenheira');
    expect(second).toContain('Observação da clínica.');
  });

  it('never exceeds the notes limit and keeps the clinic notes intact', () => {
    const own = 'n'.repeat(1900);
    const merged = mergeIntakeNotes(own, block);
    expect(merged.length).toBeLessThanOrEqual(2000);
    expect(merged.startsWith(own)).toBe(true);
    expect(merged.endsWith(INTAKE_NOTES_END)).toBe(true);
    expect(mergeIntakeNotes('n'.repeat(1995), block)).toBe('n'.repeat(1995));
  });
});

describe('isAuthorizedIntake', () => {
  const secret = 'a'.repeat(64);
  it('accepts only the exact bearer secret', () => {
    expect(isAuthorizedIntake(`Bearer ${secret}`, secret)).toBe(true);
    expect(isAuthorizedIntake(`Bearer ${secret}x`, secret)).toBe(false);
    expect(isAuthorizedIntake(secret, secret)).toBe(false);
    expect(isAuthorizedIntake(null, secret)).toBe(false);
  });

  it('refuses everything when the secret is missing or too short', () => {
    expect(isAuthorizedIntake('Bearer ', undefined)).toBe(false);
    expect(isAuthorizedIntake('Bearer short', 'short')).toBe(false);
  });
});
