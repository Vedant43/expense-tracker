import { expect, it } from 'vitest';
import { z } from 'zod';
import { newId } from '../src/web/newId.ts';

it('makes different ids that the server accepts', () => {
  const ids = Array.from({ length: 1000 }, newId);
  expect(new Set(ids).size).toBe(1000);
  expect(ids.every((id) => z.uuidv4().safeParse(id).success)).toBe(true);
});
