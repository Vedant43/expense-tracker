// @vitest-environment jsdom
import { screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { renderApp } from '../support/renderApp.tsx';
import { useSignedInUser } from '../support/signedInApp.ts';

const signedInUser = useSignedInUser();

it('has five destinations in order', async () => {
  renderApp(signedInUser());
  const navigation = await screen.findByRole('navigation', { name: 'Main' });
  const labels = [...navigation.children].map((item) => item.textContent);
  expect(labels).toEqual(['Home', 'History', 'Add', 'People', 'Insights']);
});

it('opens the chosen screen and marks it as current', async () => {
  const user = renderApp(signedInUser());
  await user.click(await screen.findByRole('link', { name: 'History' }));
  expect(await screen.findByRole('heading', { name: 'History' })).toBeTruthy();
  const current = screen.getByRole('link', { current: 'page' });
  expect(current.textContent).toBe('History');
});

it('asks what to add', async () => {
  const user = renderApp(signedInUser());
  await user.click(await screen.findByRole('button', { name: 'Add' }));
  const choices = within(screen.getByRole('dialog', { name: 'Add' })).getAllByRole('link');
  expect(choices.map((choice) => choice.textContent)).toEqual([
    'Expense',
    'Money In',
    'Savings & Investments',
    'Transfer',
  ]);
  await user.click(screen.getByRole('link', { name: 'Expense' }));
  expect(window.location.pathname).toBe('/new/expense');
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('signs out and back in', async () => {
  const user = renderApp(signedInUser(), '/settings');
  await user.click(await screen.findByRole('button', { name: 'Sign out' }));

  await user.type(await screen.findByLabelText('Name'), 'vedant');
  await user.type(screen.getByLabelText('Password'), 'wrong');
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
  expect((await screen.findByRole('alert')).textContent).toContain('not right');

  await user.clear(screen.getByLabelText('Password'));
  await user.type(screen.getByLabelText('Password'), 'a long password');
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(await screen.findByRole('navigation', { name: 'Main' })).toBeTruthy();
});
