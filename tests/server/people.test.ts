import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import type { Lists } from '../../src/shared/api.ts';
import { useSignedInUser } from '../support/signedInApp.ts';

const signedInUser = useSignedInUser();
const getPeople = async () => (await signedInUser().get<Lists>('/api/lists')).people;

it('adds and renames people, listed by name', async () => {
  const me = signedInUser();
  const rahul = { id: randomUUID(), name: 'Rahul' };
  await me.request('PUT', '/api/people', rahul);
  await me.request('PUT', '/api/people', { id: randomUUID(), name: ' aman ' });
  expect((await getPeople()).map(({ name }) => name)).toEqual(['aman', 'Rahul']);

  await me.request('PUT', '/api/people', { ...rahul, name: 'Rahul S' });
  expect((await getPeople()).map(({ name }) => name)).toEqual(['aman', 'Rahul S']);
});

it('refuses an empty name and a name that is taken', async () => {
  const me = signedInUser();
  const empty = await me.getProblem('PUT', '/api/people', { id: randomUUID(), name: ' ' });
  expect(empty).toMatchObject({ status: 400, field: 'name' });
  const taken = await me.getProblem('PUT', '/api/people', { id: randomUUID(), name: 'AMAN' });
  expect(taken).toMatchObject({ code: 'NAME_TAKEN', field: 'name' });
});
