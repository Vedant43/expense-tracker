import { z } from 'zod';
import type { Entry } from '../../shared/api.ts';
import { ME } from '../../money/index.ts';
import { RequestError } from '../errors.ts';
import {
  amountSchema,
  happenedAtSchema,
  MAX_AMOUNT,
  readBody,
  refuseFuture,
} from '../requestValues.ts';
import { checkCategories } from './checkCategories.ts';
import { checkItems } from './checkItems.ts';
import { checkSplit } from './checkSplit.ts';

const MAX_PEOPLE = 50;
const MAX_CATEGORIES = 20;
const MAX_TAGS = 20;
const MAX_ITEMS = 100;

const text = (maxLength: number) =>
  z.string().trim().max(maxLength, `Keep this to ${maxLength} characters or fewer.`);
const choice = (message: string) => z.uuid({ error: message });

const baseFields = {
  id: z.uuid(),
  version: z.int().min(0),
  happenedAt: happenedAtSchema,
  amount: amountSchema,
  description: text(200),
};

const accountId = choice('Choose an account.');
const rupees = z.int('Enter whole rupees.').min(0, 'An amount cannot be negative.').max(MAX_AMOUNT);

const splitPartSchema = z.strictObject({
  person: z.union([z.literal(ME), z.uuid()]),
  share: rupees,
  paid: rupees,
});

const expenseSchema = z.strictObject({
  ...baseFields,
  type: z.literal('expense'),
  accountId: accountId.nullable(),
  subcategoryId: choice('Choose a category and subcategory.'),
  place: text(200),
  notes: text(2000),
  // In a fixed order, so the same people always count as the same entry.
  companions: z
    .array(z.uuid())
    .max(MAX_PEOPLE)
    .transform((ids) => [...new Set(ids)].sort()),
  split: z.array(splitPartSchema).min(2, 'Choose who was there.').max(MAX_PEOPLE).nullable(),
  loanId: choice('Choose a loan.').nullable(),
  otherCategories: z
    .array(
      z.strictObject({
        subcategoryId: choice('Choose a subcategory for each part.'),
        amount: amountSchema,
      }),
    )
    .max(MAX_CATEGORIES),
  tags: z.array(text(60).min(1, 'Enter a name for the tag.')).max(MAX_TAGS),
  items: z
    .array(
      z.strictObject({
        name: text(100).min(1, 'Name each item.'),
        amount: z.int('Enter whole rupees.').min(-MAX_AMOUNT).max(MAX_AMOUNT).nullable(),
        isAdjustment: z.boolean(),
      }),
    )
    .max(MAX_ITEMS, `List ${MAX_ITEMS} items or fewer.`),
});

const treatSchema = z.strictObject({
  ...baseFields,
  type: z.literal('treat'),
  amount: baseFields.amount.nullable(),
  giverId: choice('Choose who treated you.'),
  subcategoryId: choice('Choose a category and subcategory.'),
  place: text(200),
  notes: text(2000),
});

const moneyInSchema = z.strictObject({
  ...baseFields,
  type: z.literal('money_in'),
  accountId,
  subcategoryId: choice('Choose a category and subcategory.'),
  receivedFrom: text(200),
  notes: text(2000),
});

const savingsSchema = z.strictObject({
  ...baseFields,
  type: z.literal('savings'),
  direction: z.enum(['add', 'withdraw']),
  how: z.enum(['in_place', 'across', 'external']),
  subcategoryId: choice('Choose a category and subcategory.'),
  accountId,
  toAccountId: choice('Choose the account it goes to.').nullable(),
});

const transferSchema = z.strictObject({
  ...baseFields,
  type: z.literal('transfer'),
  accountId,
  toAccountId: choice('Choose the account it goes to.'),
});

const entrySchema = z.discriminatedUnion('type', [
  expenseSchema,
  treatSchema,
  moneyInSchema,
  savingsSchema,
  transferSchema,
]);

const personId = z.uuid();

/** What happened to money paid too much, for each person. */
export const choicesSchema = z
  .array(
    z.discriminatedUnion('kind', [
      z.strictObject({ personId, kind: z.literal('credit') }),
      z.strictObject({ personId, kind: z.literal('returned'), accountId }),
      z.strictObject({ personId, kind: z.literal('move'), toBillId: z.uuid() }),
    ]),
  )
  .max(MAX_PEOPLE);

export const overpaidSchema = z.strictObject({ entry: z.unknown(), choices: choicesSchema });

/** Checks an entry sent by a device. `localNow` is the user's own clock time. */
export function parseEntry(input: unknown, localNow: string): Entry {
  const entry = readBody(entrySchema, input);
  refuseFuture(entry.happenedAt, localNow);
  if (entry.type === 'savings' && (entry.how === 'across') !== (entry.toAccountId !== null)) {
    const message = 'Choose a second account only when the money moves between accounts.';
    throw new RequestError(400, 'BAD_ACCOUNT', message, 'toAccountId');
  }
  if ('toAccountId' in entry && entry.accountId === entry.toAccountId) {
    const message = 'Choose two different accounts.';
    throw new RequestError(400, 'SAME_ACCOUNT', message, 'toAccountId');
  }
  if (entry.type === 'expense') {
    checkCategories(entry);
    checkItems(entry);
    checkSplit(entry);
  }
  return entry;
}
