import { z } from 'zod';
import { listSchema } from '@/schemas/list.schema';

// A datetime-local input gives a local time as text ('2026-12-15T10:00'), or '' when empty.
// The schema turns it into a Date, so the form's input type (string) and output type (Date) differ
const dateTime = z
  .string()
  .min(1, { error: 'Вкажіть дату й час' })
  .transform((value) => new Date(value));

// Edit form: an existing booking may already have started, so only the order of times is checked
export const bookingSchema = z
  .object({
    resourceId: z.uuid({ error: 'Оберіть ресурс' }),
    startTime: dateTime,
    endTime: dateTime,
  })
  // Compares two fields, so it runs on the whole object and reports under the end time
  .refine((values) => values.endTime > values.startTime, {
    error: 'Кінець має бути пізніше за початок',
    path: ['endTime'],
  });

// New bookings also can't start in the past (a client rule: the API accepts any time)
export const newBookingSchema = bookingSchema.refine((values) => values.startTime > new Date(), {
  error: 'Початок не може бути в минулому',
  path: ['startTime'],
});

export type BookingInput = z.input<typeof bookingSchema>;
export type BookingOutput = z.output<typeof bookingSchema>;

// `from` and `to` are days ('2026-12-15') from date inputs
export const bookingListSchema = listSchema.omit({ q: true }).extend({
  sort: z.enum(['startTime', 'endTime']).catch('startTime'),
  resourceId: z.uuid().optional().catch(undefined),
  from: z.iso.date().optional().catch(undefined),
  to: z.iso.date().optional().catch(undefined),
});
