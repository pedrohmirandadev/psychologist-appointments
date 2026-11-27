import { test } from 'vitest';
import assert from 'node:assert/strict';
import { clientSchema, isValidCpf } from '../../src/features/clients/validation.ts';
import { appointmentCreateSchema } from '../../src/lib/validators.ts';

test('name-only clients do not require contact details or login', () => {
  const data = clientSchema.parse({ fullName: '  Ana Souza  ' });
  assert.equal(data.fullName, 'Ana Souza');
  assert.equal(data.email, '');
  assert.equal(data.cpf, '');
  assert.equal(data.defaultRemotePrice, undefined);
});

test('CPF accepts valid formatting and rejects repeated or incorrect digits', () => {
  assert.equal(isValidCpf('529.982.247-25'), true);
  assert.equal(clientSchema.parse({ fullName: 'Ana Souza', cpf: '529.982.247-25' }).cpf, '52998224725');
  for (const cpf of ['11111111111', '00000000000', '52998224724', '123']) {
    assert.equal(clientSchema.safeParse({ fullName: 'Ana Souza', cpf }).success, false);
  }
});

test('optional information validates email, date and prices when supplied', () => {
  for (const details of [{ email: 'invalid' }, { birthDate: '2020-02-31' }, { birthDate: '2999-01-01' }, { defaultRemotePrice: -1 }]) {
    assert.equal(clientSchema.safeParse({ fullName: 'Ana Souza', ...details }).success, false);
  }
  assert.equal(clientSchema.safeParse({ fullName: 'Ana Souza', defaultRemotePrice: null, defaultOnsitePrice: 0 }).success, true);
});

test('appointments require a client record or a new name, with valid times', () => {
  const appointment = { title: 'Consulta', startDateTime: '2030-01-02T12:00:00.000Z', endDateTime: '2030-01-02T13:00:00.000Z', duration: 60 };
  assert.equal(appointmentCreateSchema.safeParse(appointment).success, false);
  assert.equal(appointmentCreateSchema.safeParse({ ...appointment, clientName: 'Ana Souza' }).success, true);
  assert.equal(appointmentCreateSchema.safeParse({ ...appointment, clientId: 'c958aa9a-ae67-4ae5-b331-6bc9c678ba9a' }).success, true);
  assert.equal(appointmentCreateSchema.safeParse({ ...appointment, clientName: 'Ana Souza', endDateTime: appointment.startDateTime }).success, false);
});
