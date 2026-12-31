import { Hono } from 'hono';
import { z } from 'zod';
import type { SignedInEnv } from '../auth/routes.ts';
import { runAsUser, type Database } from '../database/connection.ts';
import { amountSchema, idSchema, readBody, readValue } from '../requestValues.ts';
import { deleteLoan, getLoansWithProgress, saveLoan } from './service.ts';

const MAX_INSTALLMENTS = 1000;
const TOO_MANY = `Enter ${MAX_INSTALLMENTS} installments or fewer.`;

const loanSchema = z
  .strictObject({
    id: z.uuid(),
    name: z
      .string()
      .trim()
      .min(1, 'Enter a name.')
      .max(60, 'Keep the name to 60 characters or fewer.'),
    referenceValue: amountSchema.nullable(),
    totalInstallments: z
      .int()
      .min(1, 'Enter at least one installment.')
      .max(MAX_INSTALLMENTS, TOO_MANY)
      .nullable(),
    installmentsPaidBefore: z.int().min(0).max(MAX_INSTALLMENTS, TOO_MANY),
    archived: z.boolean(),
  })
  .refine(
    ({ totalInstallments, installmentsPaidBefore }) =>
      totalInstallments === null || installmentsPaidBefore <= totalInstallments,
    {
      path: ['installmentsPaidBefore'],
      message: 'You cannot have paid more installments than the loan has.',
    },
  );

export function createLoanRoutes(database: Database) {
  const routes = new Hono<SignedInEnv>();

  routes.get('/', async (c) =>
    c.json(await runAsUser(database, c.get('user').id, getLoansWithProgress)),
  );

  routes.put('/', async (c) => {
    const loan = readBody(loanSchema, await c.req.json());
    await saveLoan(database, c.get('user').id, loan);
    return c.body(null, 204);
  });

  routes.delete('/:id', async (c) => {
    const id = readValue(idSchema, c.req.param('id'));
    await deleteLoan(database, c.get('user').id, id);
    return c.body(null, 204);
  });

  return routes;
}
