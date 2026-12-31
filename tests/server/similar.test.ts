import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import type { Entry, SimilarEntry } from '../../src/shared/api.ts';
import { useSignedInUser } from '../support/signedInApp.ts';

const signedInUser = useSignedInUser();

async function findSimilar(entry: Entry): Promise<Entry | null> {
  const response = await signedInUser().request('POST', '/api/entries/similar', entry);
  expect(response.status).toBe(200);
  return ((await response.json()) as SimilarEntry).entry;
}

it('finds an expense with the same day, amount and subcategory', async () => {
  const me = signedInUser();
  const saved = await me.save({ ...me.coffee(), description: 'Filter coffee', place: 'Cafe' });
  const again = { ...saved, id: randomUUID(), version: 0 };

  expect(await findSimilar(again)).toMatchObject({ id: saved.id });
  expect(await findSimilar({ ...again, description: '', place: 'CAFE' })).not.toBeNull();
  expect(await findSimilar(saved)).toBeNull(); // Itself, sent again after a lost answer.

  expect(await findSimilar({ ...again, amount: saved.amount + 1 })).toBeNull();
  expect(await findSimilar({ ...again, place: 'Office' })).toBeNull();
  expect(await findSimilar({ ...again, happenedAt: '2026-01-02T09:00:00' })).toBeNull();
  expect(await findSimilar({ ...again, subcategoryId: me.idOf('expense:Dinner') })).toBeNull();
});

it('compares the accounts of a transfer', async () => {
  const me = signedInUser();
  const saved = await me.save(me.cashWithdrawal());
  const again = { ...saved, id: randomUUID(), version: 0 };
  expect(await findSimilar(again)).toMatchObject({ id: saved.id });
  expect(await findSimilar({ ...again, accountId: me.idOf('PNB') })).toBeNull();
});
