import { Hono } from 'hono';
import { z } from 'zod';
import type { SignedInEnv } from '../auth/routes.ts';
import type { Database } from '../database/connection.ts';
import { idSchema, readBody, readValue } from '../requestValues.ts';
import { moveEntries } from './moveEntries.ts';
import {
  deleteFromList,
  LIST_NAMES,
  reorder,
  saveAccount,
  saveCategory,
  saveSubcategory,
  setArchived,
  setDefaultAccount,
} from './service.ts';

const listSchema = z.enum(LIST_NAMES);
const accountSchema = z.strictObject({
  id: z.uuid(),
  name: z
    .string()
    .trim()
    .min(1, 'Enter a name.')
    .max(60, 'Keep the name to 60 characters or fewer.'),
});
/** The name of a drawing that comes with the app. */
const icon = z.string().max(40).nullable();
const categorySchema = accountSchema.extend({
  kind: z.enum(['expense', 'money_in', 'savings']),
  icon,
});
const subcategorySchema = accountSchema.extend({ categoryId: z.uuid(), icon });
const orderSchema = z.strictObject({ ids: z.array(z.uuid()).max(500) });
const moveSchema = z.strictObject({ toId: z.uuid() });
const archivedSchema = z.strictObject({ archived: z.boolean() });

export function createListRoutes(database: Database) {
  const routes = new Hono<SignedInEnv>();

  routes.put('/accounts', async (c) => {
    await saveAccount(database, c.get('user').id, readBody(accountSchema, await c.req.json()));
    return c.body(null, 204);
  });

  routes.put('/accounts/:id/default', async (c) => {
    const id = readValue(idSchema, c.req.param('id'));
    await setDefaultAccount(database, c.get('user').id, id);
    return c.body(null, 204);
  });

  routes.put('/categories', async (c) => {
    await saveCategory(database, c.get('user').id, readBody(categorySchema, await c.req.json()));
    return c.body(null, 204);
  });

  routes.put('/subcategories', async (c) => {
    const subcategory = readBody(subcategorySchema, await c.req.json());
    await saveSubcategory(database, c.get('user').id, subcategory);
    return c.body(null, 204);
  });

  routes.put('/subcategories/:id/entries', async (c) => {
    const fromId = readValue(idSchema, c.req.param('id'));
    const { toId } = readBody(moveSchema, await c.req.json());
    return c.json(await moveEntries(database, c.get('user').id, fromId, toId));
  });

  routes.put('/:list/order', async (c) => {
    const list = readValue(listSchema, c.req.param('list'));
    const { ids } = readBody(orderSchema, await c.req.json());
    await reorder(database, c.get('user').id, list, ids);
    return c.body(null, 204);
  });

  routes.put('/:list/:id/archived', async (c) => {
    const list = readValue(listSchema, c.req.param('list'));
    const id = readValue(idSchema, c.req.param('id'));
    const { archived } = readBody(archivedSchema, await c.req.json());
    await setArchived(database, c.get('user').id, list, { id, archived });
    return c.body(null, 204);
  });

  routes.delete('/:list/:id', async (c) => {
    const list = readValue(listSchema, c.req.param('list'));
    const id = readValue(idSchema, c.req.param('id'));
    await deleteFromList(database, c.get('user').id, list, id);
    return c.body(null, 204);
  });

  return routes;
}
