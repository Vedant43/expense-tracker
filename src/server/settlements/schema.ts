import { z } from 'zod';
import type { Settlement } from '../../shared/api.ts';
import { amountSchema, happenedAtSchema, readBody, refuseFuture } from '../requestValues.ts';

const MAX_BILLS = 500;

const baseFields = {
  id: z.uuid(),
  happenedAt: happenedAtSchema,
  personId: z.uuid(),
};

const billAmountSchema = z.strictObject({ billId: z.uuid(), amount: amountSchema });
const billAmounts = z.array(billAmountSchema).min(1, 'Choose at least one bill.').max(MAX_BILLS);

const paymentSchema = z.strictObject({
  ...baseFields,
  type: z.literal('payment'),
  direction: z.enum(['received', 'paid']),
  accountId: z.uuid({ error: 'Choose an account.' }),
  amount: amountSchema,
  allocations: z
    .array(z.strictObject({ kind: z.enum(['bill', 'credit']), id: z.uuid(), amount: amountSchema }))
    .max(MAX_BILLS),
});

const setOffSchema = z.strictObject({
  ...baseFields,
  type: z.literal('set_off'),
  theyOweMe: billAmounts,
  iOweThem: billAmounts,
});

const forgivenessSchema = z.strictObject({
  ...baseFields,
  type: z.literal('forgiveness'),
  billId: z.uuid(),
  amount: amountSchema,
});

const settlementSchema = z.discriminatedUnion('type', [
  paymentSchema,
  setOffSchema,
  forgivenessSchema,
]);

export function parseSettlement(input: unknown, localNow: string): Settlement {
  const settlement = readBody(settlementSchema, input);
  refuseFuture(settlement.happenedAt, localNow);
  return settlement;
}
