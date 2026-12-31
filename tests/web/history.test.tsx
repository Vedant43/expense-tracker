// @vitest-environment jsdom
import { screen, waitFor } from '@testing-library/react';
import { beforeAll, expect, it } from 'vitest';
import { renderApp } from '../support/renderApp.tsx';
import { useSignedInUser } from '../support/signedInApp.ts';

const signedInUser = useSignedInUser();

beforeAll(async () => {
  const me = signedInUser();
  await me.save(me.coffee({ description: 'January coffee' }));
  await me.save(me.salary({ description: 'January pay', happenedAt: '2026-01-01T09:00:00' }));
  await me.save(me.coffee({ description: 'Old coffee', happenedAt: '2025-11-05T09:00:00' }));
});

const shownTitles = () =>
  [...document.querySelectorAll('.entry-title')].map((title) => title.textContent);

it('groups a month by day, newest first', async () => {
  renderApp(signedInUser(), '/history?month=2026-01');
  const days = await screen.findAllByRole('heading', { level: 2, name: /day, / });
  expect(days.map((day) => day.textContent)).toEqual([
    'Saturday, 31 January 2026',
    'Thursday, 1 January 2026',
  ]);
  expect(shownTitles()).toEqual(['January coffee', 'January pay']);
});

it('filters by type and searches every month', async () => {
  const user = renderApp(signedInUser(), '/history?month=2026-01');
  await user.click(await screen.findByLabelText('Money In'));
  await waitFor(() => expect(shownTitles()).toEqual(['January pay']));

  await user.click(screen.getByLabelText('All'));
  await user.type(screen.getByLabelText('Search'), 'coffee');
  await waitFor(() => expect(shownTitles()).toEqual(['January coffee', 'Old coffee']));

  await user.type(screen.getByLabelText('Search'), ' xyz');
  expect(await screen.findByText('No entries found.')).toBeTruthy();
});

it('returns to the same month after looking at an entry', async () => {
  const user = renderApp(signedInUser(), '/history?month=2025-11');
  await user.click(await screen.findByRole('link', { name: /^Old coffee/ }));
  await user.click(await screen.findByRole('button', { name: 'Cancel' }));
  expect(await screen.findByRole('heading', { name: 'November 2025' })).toBeTruthy();
});
