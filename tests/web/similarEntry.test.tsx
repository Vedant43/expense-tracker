// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { today } from '../../src/web/localTime.ts';
import { renderApp } from '../support/renderApp.tsx';
import { findSavedEntries, useSignedInUser } from '../support/signedInApp.ts';

const signedInUser = useSignedInUser();

it('asks before saving nearly the same entry, and still allows it', async () => {
  const me = signedInUser();
  const saved = await me.save({ ...me.coffee(), happenedAt: `${today()}T00:00:00` });
  const user = renderApp(me, `/entries/expense/${saved.id}/repeat`);
  await user.click(await screen.findByRole('button', { name: /^Save/ }));

  const question = within(await screen.findByRole('dialog', { name: 'Already added?' }));
  await user.click(question.getByRole('button', { name: 'Cancel' }));
  expect(await findSavedEntries(me, '')).toHaveLength(1);

  await user.click(screen.getByRole('button', { name: /^Save/ }));
  await user.click(await screen.findByRole('button', { name: 'Save this one too' }));
  await waitFor(async () => expect(await findSavedEntries(me, '')).toHaveLength(2));
});
