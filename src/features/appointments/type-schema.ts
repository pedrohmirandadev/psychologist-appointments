import { z } from 'zod';

/** Services: messages are localized here so the form and the server action show the same text. */
export function appointmentTypeFormSchema(pt: boolean) {
  const durationError = pt ? 'Informe uma duração entre 15 e 480 minutos.' : 'Enter a duration between 15 and 480 minutes.';
  const priceError = pt ? 'Informe o valor do serviço. Use 0 se for gratuito.' : 'Enter the service price. Use 0 if it is free.';
  return z.object({
    name: z.string().trim()
      .min(2, pt ? 'Informe o nome do serviço.' : 'Enter the service name.')
      .max(120, pt ? 'Use até 120 caracteres.' : 'Use up to 120 characters.'),
    description: z.string().trim().max(500, pt ? 'Use até 500 caracteres.' : 'Use up to 500 characters.'),
    // Same limits as an appointment, so the suggested duration can always be saved.
    defaultDuration: z.number({ error: durationError }).int(durationError).min(15, durationError).max(480, durationError),
    defaultPrice: z.number({ error: priceError })
      .min(0, pt ? 'O valor não pode ser negativo.' : 'The price cannot be negative.')
      .max(99999.99, pt ? 'O valor máximo é R$ 99.999,99.' : 'The maximum price is R$99,999.99.')
      .nullable()
      .refine((value) => value !== null, priceError)
      .transform((value) => value as number),
    color: z.string().regex(/^#([0-9a-fA-F]{3}){1,2}$/, pt ? 'Escolha uma cor válida.' : 'Choose a valid color.'),
    isRemote: z.boolean().nullable(),
    isDefault: z.boolean(),
  });
}

export type AppointmentTypeInput = z.input<ReturnType<typeof appointmentTypeFormSchema>>;
export type AppointmentTypeValues = z.output<ReturnType<typeof appointmentTypeFormSchema>>;

export type AppointmentTypeRow = {
  id: string; name: string; description: string | null; default_duration: number; default_price: number | string;
  color: string; is_active: boolean; is_default: boolean; is_remote: boolean | null;
};

export const NEW_APPOINTMENT_TYPE: AppointmentTypeInput = {
  name: '', description: '', defaultDuration: 60, defaultPrice: null, color: '#1d6a73', isRemote: null, isDefault: false,
};

export function toAppointmentTypeInput(row: AppointmentTypeRow): AppointmentTypeInput {
  return {
    name: row.name, description: row.description ?? '', defaultDuration: row.default_duration, defaultPrice: Number(row.default_price),
    color: row.color, isRemote: row.is_remote, isDefault: row.is_default,
  };
}
