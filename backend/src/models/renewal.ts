import { z } from "zod";
import { currencies, type Renewal, type RenewalRules } from "../../../shared/renewal";

export const dueDate = z.string().regex(/^[1-9]\d{3}-\d{2}-\d{2}$/).refine(date =>
  Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date
);

const schedule = z.object({
  days: z.array(z.number().int().min(0).max(365)).min(1).max(30)
    .refine(days => new Set(days).size === days.length),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5][05]$/),
  overdue: z.boolean(),
  includeAuto: z.boolean(),
}).strict();

export const renewalSchema: z.ZodType<Renewal> = z.object({
  due: dueDate.nullable(),
  provider: z.string().trim().max(80).regex(/^[^\r\n]*$/),
  amount: z.number().finite().min(0).max(999999999).multipleOf(0.01).nullable(),
  currency: z.enum(currencies),
  months: z.number().int().min(1).max(120).nullable(),
  auto: z.boolean(),
  remind: z.boolean(),
  schedule: schedule.nullable(),
}).strict();

export const rulesSchema: z.ZodType<RenewalRules> = schedule.extend({
  enabled: z.boolean(),
  inheritChannels: z.boolean().optional(),
  channels: z.array(z.number().int().positive()).max(20)
    .refine(ids => new Set(ids).size === ids.length),
  template: z.string().trim().max(500),
  language: z.enum(["zh", "en"]),
}).refine(rule => !rule.enabled || rule.inheritChannels || rule.channels.length > 0);
