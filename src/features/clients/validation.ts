import { z } from 'zod';

export function isValidCpf(value: string) {
  const digits = value.replace(/\D/g, '');
  if (!/^\d{11}$/.test(digits) || /^(\d)\1{10}$/.test(digits)) return false;
  for (let length = 9; length <= 10; length++) {
    const sum = [...digits.slice(0, length)].reduce((total, digit, index) => total + Number(digit) * (length + 1 - index), 0);
    const check = (sum * 10) % 11;
    if ((check === 10 ? 0 : check) !== Number(digits[length])) return false;
  }
  return true;
}

export function createClientSchema(locale: 'pt-BR' | 'en-US' = 'pt-BR') {
  const pt = locale === 'pt-BR';
  const optionalText = (max: number) => z.string().trim().max(max).optional().default('');
  return z.object({
    id: z.string().uuid().optional(),
    fullName: z.string().trim().min(2, pt ? 'Informe o nome do cliente.' : 'Enter the client name.').max(160),
    email: optionalText(254).refine((value) => !value || z.email().safeParse(value).success, pt ? 'Informe um e-mail válido.' : 'Enter a valid email address.'),
    phone: optionalText(40),
    cpf: optionalText(20).transform((value) => value.replace(/\D/g, '')).refine((value) => !value || isValidCpf(value), pt ? 'Informe um CPF válido ou deixe em branco.' : 'Enter a valid CPF or leave it blank.'),
    birthDate: optionalText(10).refine((value) => {
      if (!value) return true;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
      const date = new Date(`${value}T12:00:00Z`);
      return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value && value <= new Date().toISOString().slice(0, 10);
    }, pt ? 'Informe uma data de nascimento válida.' : 'Enter a valid birth date.'),
    address: optionalText(500),
    emergencyContactName: optionalText(160),
    emergencyContactPhone: optionalText(40),
    notes: optionalText(2000),
    defaultRemotePrice: z.number().finite().nonnegative().nullable().optional(),
    defaultOnsitePrice: z.number().finite().nonnegative().nullable().optional(),
    birthdayMonth: z.number().int().min(1).max(12).nullable().optional(),
    birthdayDay: z.number().int().min(1).max(31).nullable().optional(),
    invoiceRequired: z.boolean().default(false),
    billingDay: z.number().int().min(1).max(28).nullable().optional(),
    preferredOnsiteWeekdays: z.array(z.number().int().min(0).max(6)).max(7).default([]),
  }).refine((value) => {
    if (value.birthdayMonth == null && value.birthdayDay == null) return true;
    if (value.birthdayMonth == null || value.birthdayDay == null) return false;
    const date = new Date(Date.UTC(2000, value.birthdayMonth - 1, value.birthdayDay));
    return date.getUTCMonth() === value.birthdayMonth - 1;
  }, {
    message: pt ? 'Informe dia e mês válidos para o aniversário.' : 'Enter a valid birthday day and month.',
    path: ['birthdayDay'],
  });
}

export const clientSchema = createClientSchema();
export type ClientFormValues = z.input<typeof clientSchema>;
