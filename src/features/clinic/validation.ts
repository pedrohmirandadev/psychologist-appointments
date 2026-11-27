import { z } from 'zod';

export const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
});
export const birthdaySchema = z.object({
  id: z.string().uuid().optional(), name: z.string().trim().min(2).max(200),
  month: z.coerce.number().int().min(1).max(12), day: z.coerce.number().int().min(1).max(31),
  notes: z.string().trim().max(2000).default(''),
}).refine((value) => new Date(Date.UTC(2000, value.month - 1, value.day)).getUTCMonth() === value.month - 1);
export const onsiteSchema = z.object({
  id: z.string().uuid().optional(), date: dateSchema,
  startTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/), endTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  location: z.string().trim().min(2).max(250), notes: z.string().trim().max(2000).default(''),
}).refine((value) => value.endTime > value.startTime && value.endTime <= '23:59' && value.startTime >= '00:00');
export const receiptSchema = z.object({
  id: z.string().uuid(), paidAmount: z.coerce.number().finite().nonnegative(),
  paidAt: dateSchema.or(z.literal('')), bank: z.string().trim().max(100),
  invoiceNumber: z.string().trim().max(100), notes: z.string().trim().max(2000),
}).refine((value) => value.paidAmount === 0 || Boolean(value.paidAt));
