// @vitest-environment jsdom
import { screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { applySavedTheme } from '../../src/web/theme/useTheme.ts';
import { renderApp } from '../support/renderApp.tsx';
import { useSignedInUser } from '../support/signedInApp.ts';

const signedInUser = useSignedInUser();

it('starts dark and remembers a switch to light', async () => {
  const shownTheme = () => document.documentElement.dataset.theme;
  applySavedTheme();
  expect(shownTheme()).toBe('dark');

  const user = renderApp(signedInUser(), '/settings');
  await user.click(await screen.findByLabelText('Light'));
  expect(shownTheme()).toBe('light');

  delete document.documentElement.dataset.theme;
  applySavedTheme();
  expect(shownTheme()).toBe('light');
});
