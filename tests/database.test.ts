import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { PGlite, type Transaction } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';

/** PGlite is the real PostgreSQL engine running inside this process, so no server is needed. */
const db = new PGlite();
const folder = new URL('../db/migrations/', import.meta.url);

interface User {
  id: string;
  account: string;
  coffee: string;
  salary: string;
  friend: string;
}
let me: User;
let stranger: User;

async function one<T>(sql: string, params: unknown[] = []): Promise<T> {
  const { rows } = await db.query<T>(sql, params);
  expect(rows).toHaveLength(1);
  return rows[0]!;
}

async function createUser(username: string): Promise<User> {
  const { id } = await one<{ id: string }>(
    "INSERT INTO users (username, password_hash) VALUES ($1, 'x') RETURNING id",
    [username],
  );
  await db.query('SELECT create_default_lists($1)', [id]);
  const sub = async (name: string) =>
    (
      await one<{ id: string }>('SELECT id FROM subcategories WHERE user_id = $1 AND name = $2', [
        id,
        name,
      ])
    ).id;
  return {
    id,
    account: (
      await one<{ id: string }>('SELECT id FROM accounts WHERE user_id = $1 AND is_default', [id])
    ).id,
    coffee: await sub('Coffee'),
    salary: await sub('Salary'),
    friend: (
      await one<{ id: string }>(
        "INSERT INTO people (user_id, name) VALUES ($1, 'Rahul') RETURNING id",
        [id],
      )
    ).id,
  };
}

/** Runs queries the way the server will: in a transaction, limited to one user. */
const as = <T>(user: User | null, work: (tx: Transaction) => Promise<T>) =>
  db.transaction(async (tx) => {
    await tx.exec('SET LOCAL ROLE expense_app');
    await tx.query("SELECT set_config('app.user_id', $1, true)", [user?.id ?? '']);
    return work(tx);
  });

async function addCoffee(
  tx: Transaction,
  user: User,
  changes: { id?: string; share?: number; subcategory?: string; account?: string } = {},
) {
  const id = changes.id ?? randomUUID();
  await tx.query(
    "INSERT INTO bills (user_id, id, happened_at, total) VALUES ($1, $2, '2026-01-31 23:30', 30)",
    [user.id, id],
  );
  await tx.query(
    'INSERT INTO bill_lines (user_id, id, bill_id, position, subcategory_id, amount) VALUES ($1, $2, $3, 1, $4, 30)',
    [user.id, randomUUID(), id, changes.subcategory ?? user.coffee],
  );
  await tx.query(
    'INSERT INTO bill_shares (user_id, bill_id, position, amount) VALUES ($1, $2, 1, $3)',
    [user.id, id, changes.share ?? 30],
  );
  await tx.query(
    'INSERT INTO bill_payments (user_id, bill_id, position, account_id, amount) VALUES ($1, $2, 1, $3, 30)',
    [user.id, id, changes.account ?? user.account],
  );
  return id;
}

beforeAll(async () => {
  for (const file of readdirSync(folder)
    .filter((f) => f.endsWith('.sql'))
    .sort()) {
    await db.exec(readFileSync(new URL(file, folder), 'utf8'));
  }
  me = await createUser('me');
  stranger = await createUser('stranger');
}, 60_000);

describe('default lists', () => {
  it('keep the order in PRODUCT.md, with Other last everywhere', async () => {
    const { rows } = await db.query<{ kind: string; name: string; children: string[] }>(
      `SELECT c.kind, c.name, array_agg(s.name ORDER BY s.position) AS children
         FROM categories c JOIN subcategories s ON s.category_id = c.id
        WHERE c.user_id = $1 GROUP BY c.id ORDER BY c.kind, c.position`,
      [me.id],
    );
    expect(rows.filter((r) => r.kind === 'expense').map((r) => r.name)).toEqual([
      'Food & Drinks',
      'Entertainment',
      'Learning & Exploration',
      'Utilities',
      'Social',
      'Transport',
      'Shopping',
      'Financial Expenses',
      'Health & Fitness',
      'Miscellaneous',
    ]);
    expect(rows[0]!.children).toEqual([
      'Dinner',
      'Quick Bites',
      'Coffee',
      'Pantry Snacks',
      'Other',
    ]);
    expect(rows.every((r) => r.children.at(-1) === 'Other')).toBe(true);
    expect(rows).toHaveLength(17);
  });
  it('start with SBI, PNB and Cash', async () => {
    const { rows } = await db.query<{ name: string }>(
      'SELECT name FROM accounts WHERE user_id = $1 ORDER BY position',
      [me.id],
    );
    expect(rows.map((r) => r.name)).toEqual(['SBI', 'PNB', 'Cash']);
  });
});

describe("8: one user cannot reach another user's records", () => {
  let bill: string;
  beforeAll(async () => {
    bill = await as(me, (tx) => addCoffee(tx, me));
  });

  it('not even with the exact id', async () => {
    const read = (user: User | null) =>
      as(
        user,
        async (tx) => (await tx.query('SELECT 1 FROM bills WHERE id = $1', [bill])).rows.length,
      );
    expect(await read(me)).toBe(1);
    expect(await read(stranger)).toBe(0);
    expect(await read(null)).toBe(0);
  });
  it('cannot change or delete them', async () => {
    await as(stranger, async (tx) => {
      expect(
        (await tx.query("UPDATE bills SET description = 'x' WHERE id = $1", [bill])).affectedRows,
      ).toBe(0);
      expect((await tx.query('DELETE FROM bills WHERE id = $1', [bill])).affectedRows).toBe(0);
    });
  });
  it('cannot add records in their name', async () => {
    await expect(as(stranger, (tx) => addCoffee(tx, me))).rejects.toThrow('row-level security');
  });
  it('cannot link to their accounts', async () => {
    await expect(
      as(stranger, (tx) => addCoffee(tx, stranger, { account: me.account })),
    ).rejects.toThrow('foreign key');
  });
  it('cannot read passwords or sessions', async () => {
    await expect(as(me, (tx) => tx.query('SELECT * FROM users'))).rejects.toThrow(
      'permission denied',
    );
    await expect(as(me, (tx) => tx.query('SELECT * FROM sessions'))).rejects.toThrow(
      'permission denied',
    );
  });
  it('covers every table that belongs to a user', async () => {
    const { rows } = await db.query<{ name: string }>(
      `SELECT c.relname AS name FROM pg_class c JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'user_id'
        WHERE c.relkind = 'r' AND NOT c.relrowsecurity`,
    );
    expect(rows.map((r) => r.name)).toEqual(['sessions']);
  });
});

describe('guards', () => {
  it('refuse the same save twice', async () => {
    const id = randomUUID();
    await as(me, (tx) => addCoffee(tx, me, { id }));
    await expect(as(me, (tx) => addCoffee(tx, me, { id }))).rejects.toThrow('duplicate key');
  });
  it('refuse a bill that does not add up', async () => {
    await expect(as(me, (tx) => addCoffee(tx, me, { share: 20 }))).rejects.toThrow(
      'does not add up',
    );
  });
  it('refuse a Money In category on an expense', async () => {
    await expect(as(me, (tx) => addCoffee(tx, me, { subcategory: me.salary }))).rejects.toThrow(
      'foreign key',
    );
  });
  it('refuse to delete a used account, but allow archiving it', async () => {
    await as(me, (tx) => addCoffee(tx, me));
    await expect(
      as(me, (tx) => tx.query('DELETE FROM accounts WHERE id = $1', [me.account])),
    ).rejects.toThrow('foreign key');
    await as(me, (tx) =>
      tx.query('UPDATE accounts SET archived = true WHERE id = $1', [me.account]),
    );
  });
  it('refuse to delete a bill that has a repayment', async () => {
    const bill = await as(me, (tx) => addCoffee(tx, me));
    const settlement = randomUUID();
    await as(me, async (tx) => {
      await tx.query(
        "INSERT INTO settlements (user_id, id, happened_at, person_id, direction, account_id, amount) VALUES ($1, $2, '2026-02-01', $3, 'received', $4, 10)",
        [me.id, settlement, me.friend, me.account],
      );
      await tx.query(
        'INSERT INTO settlement_allocations (user_id, settlement_id, position, bill_id, amount) VALUES ($1, $2, 1, $3, 10)',
        [me.id, settlement, bill],
      );
    });
    await expect(
      as(me, (tx) => tx.query('DELETE FROM bills WHERE id = $1', [bill])),
    ).rejects.toThrow('foreign key');
  });
  it('delete an unlinked bill together with its details', async () => {
    const bill = await as(me, (tx) => addCoffee(tx, me));
    await as(me, (tx) => tx.query('DELETE FROM bills WHERE id = $1', [bill]));
    expect((await db.query('SELECT 1 FROM bill_shares WHERE bill_id = $1', [bill])).rows).toEqual(
      [],
    );
  });
  it('keep late-night entries in the month they happened', async () => {
    const bill = await as(me, (tx) => addCoffee(tx, me));
    const read = (zone: string) =>
      db.transaction(async (tx) => {
        await tx.exec(`SET LOCAL TIME ZONE '${zone}'`);
        return (
          await tx.query<{ m: string }>(
            "SELECT to_char(happened_at, 'YYYY-MM') AS m FROM bills WHERE id = $1",
            [bill],
          )
        ).rows[0]!.m;
      });
    expect([await read('Asia/Kolkata'), await read('America/New_York')]).toEqual([
      '2026-01',
      '2026-01',
    ]);
  });
});
