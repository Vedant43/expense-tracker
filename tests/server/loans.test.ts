import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import type { HomeSummary, Loan } from '../../src/shared/api.ts';
import { useSignedInUser } from '../support/signedInApp.ts';

const signedInUser = useSignedInUser();

const newLoan = (changes: Partial<Loan> = {}): Loan => ({
  id: randomUUID(),
  name: `Laptop ${randomUUID()}`,
  referenceValue: 60_000,
  totalInstallments: 12,
  installmentsPaidBefore: 0,
  archived: false,
  ...changes,
});
async function save(loan: Loan): Promise<Loan> {
  const response = await signedInUser().request('PUT', '/api/loans', loan);
  expect(response.status).toBe(204);
  return loan;
}

it('counts only the installments that were paid', async () => {
  const me = signedInUser();
  const loan = newLoan({ installmentsPaidBefore: 2 });
  await save(loan);
  for (const day of ['05', '06', '07']) {
    const installment = me.coffee({
      amount: 5000,
      happenedAt: `2025-05-${day}T10:00:00`,
      subcategoryId: me.idOf('expense:EMI'),
      loanId: loan.id,
    });
    expect((await me.save(installment)).loanId).toBe(loan.id);
  }

  const may = await me.get<HomeSummary>('/api/home?month=2025-05');
  expect(may.spending).toBe(15_000);
  expect(await me.get('/api/loans')).toEqual([
    { ...loan, installmentsPaid: 5, spentSoFar: 15_000 },
  ]);
  expect(await me.getProblem('DELETE', `/api/loans/${loan.id}`)).toMatchObject({ code: 'IN_USE' });
});

it('refuses new installments of an archived loan', async () => {
  const me = signedInUser();
  const loan = newLoan();
  await save(loan);
  const saved = await me.save(me.coffee({ loanId: loan.id }));
  await save({ ...loan, archived: true });

  const another = me.coffee({ loanId: loan.id });
  expect(await me.getProblem('PUT', '/api/entries', another)).toMatchObject({ field: 'loanId' });
  expect((await me.save({ ...saved, amount: 40 })).amount).toBe(40);
});

it('accepts an installment of a shared bill', async () => {
  const me = signedInUser();
  const loan = newLoan();
  await save(loan);
  const friend = await me.addPerson('Rahul');
  const split = [
    { person: 'me', share: 15, paid: 30 },
    { person: friend, share: 15, paid: 0 },
  ];
  expect((await me.save(me.coffee({ loanId: loan.id, split }))).split).toEqual(split);
});

it('refuses a loan with more installments paid than it has, or a name used twice', async () => {
  const me = signedInUser();
  const tooMany = newLoan({ installmentsPaidBefore: 13 });
  expect(await me.getProblem('PUT', '/api/loans', tooMany)).toMatchObject({
    field: 'installmentsPaidBefore',
  });
  const { name } = await save(newLoan());
  expect(
    await me.getProblem('PUT', '/api/loans', newLoan({ name: name.toLowerCase() })),
  ).toMatchObject({
    code: 'NAME_TAKEN',
  });
});
