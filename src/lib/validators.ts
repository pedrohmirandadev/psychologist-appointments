import { z } from 'zod';

export const appointmentStatusSchema = z.enum([
  'pending',
  'approved',
  'rejected',
  'completed',
  'cancelled',
]);

/** Titles are optional; a blank one is stored as null. */
const optionalTitle = z.string().trim().max(160).nullish().transform((value) => (value === undefined ? undefined : value || null));

export const appointmentRequestSchema = z.object({
  appointmentTypeId: z.string().min(1),
  clientId: z.string().uuid().optional(),
  title: optionalTitle,
  description: z.string().max(1000).optional(),
  notes: z.string().max(2000).optional(),
  preferredStart: z.string().min(1),
  duration: z.number().int().positive().optional(),
  isRemote: z.boolean().default(true),
  location: z.string().max(250).optional(),
  meetingUrl: z.string().url().optional().or(z.literal('')),
  price: z.number().nonnegative().optional(),
});

export const appointmentCreateSchema = z.object({
  title: optionalTitle,
  description: z.string().max(1000).optional(),
  location: z.string().max(250).optional(),
  appointmentTypeId: z.string().min(1).optional(),
  clientId: z.string().uuid().optional(),
  startDateTime: z.string().datetime(),
  endDateTime: z.string().datetime(),
  duration: z.number().int().min(15).max(480).optional(),
  price: z.number().nonnegative().default(0),
  isRemote: z.boolean().default(true),
  meetingUrl: z.string().url().optional().or(z.literal('')),
  notes: z.string().max(2000).optional(),
  status: appointmentStatusSchema.default('pending'),
  clientName: z.string().trim().min(2).max(160).optional(),
}).refine((value) => Boolean(value.clientId || value.clientName), {
  message: 'Informe o nome do cliente ou selecione um cliente existente.',
  path: ['clientName'],
}).refine((value) => new Date(value.endDateTime).getTime() > new Date(value.startDateTime).getTime(), {
  message: 'O horário final deve ser posterior ao inicial.',
  path: ['endDateTime'],
});

/** Only the fields being changed; there are no defaults, so nothing else is overwritten. */
export const appointmentUpdateSchema = z.object({
  id: z.string().uuid(),
  title: optionalTitle,
  clientId: z.string().uuid().optional(),
  appointmentTypeId: z.string().min(1).nullish(),
  startDateTime: z.string().datetime().optional(),
  duration: z.number().int().min(15).max(480).optional(),
  price: z.number().nonnegative().optional(),
  isRemote: z.boolean().optional(),
  location: z.string().trim().max(250).nullish(),
  meetingUrl: z.string().url().nullish(),
  notes: z.string().max(2000).nullish(),
}).refine((value) => (value.startDateTime === undefined) === (value.duration === undefined), { path: ['startDateTime'] });

export const appointmentScheduleSchema = z.object({
  id: z.string().uuid(),
  startDateTime: z.string().datetime(),
  duration: z.number().int().min(15).max(480),
});

export const blockedSlotSchema = z.object({
  title: z.string().min(2).max(120),
  reason: z.string().max(500).optional(),
  startAt: z.string().min(1),
  endAt: z.string().min(1),
  recurrenceRule: z.string().max(300).optional(),
  timezone: z.string().default('America/Sao_Paulo'),
}).refine((value) => new Date(value.endAt).getTime() > new Date(value.startAt).getTime(), {
  message: 'End time must be after start time.',
  path: ['endAt'],
});

export const availabilityRuleSchema = z.object({
  weekday: z.number().int().min(0).max(6),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  timezone: z.string().min(1).default('America/Sao_Paulo'),
}).refine((value) => value.endTime > value.startTime, {
  message: 'End time must be after start time.',
  path: ['endTime'],
});

export const userCreateSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  fullName: z.string().min(2).max(120),
  phone: z.string().max(40).optional(),
  role: z.enum(['admin', 'client']).default('client'),
});
