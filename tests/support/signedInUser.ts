import { randomUUID } from 'node:crypto';
import type { createApp } from '../../src/server/app.ts';
import { createUser } from '../../src/server/auth/users.ts';
import type { Database } from '../../src/server/database/connection.ts';
import type {
  Entry,
  ExpenseEntry,
  MoneyInEntry,
  SavingsEntry,
  TransferEntry,
  TreatEntry,
} from '../../src/shared/api.ts';
import { TestClient } from './testClient.ts';

type App = ReturnType<typeof createApp>;
const PASSWORD = 'a long password';

/** A signed-in user with the default lists, and shortcuts for making entries. */
export class SignedInUser extends TestClient {
  readonly #idsByName: Map<string, string>;

  private constructor(app: App, idsByName: Map<string, string>) {
    super(app);
    this.#idsByName = idsByName;
  }

  static async create(app: App, database: Database, username: string): Promise<SignedInUser> {
    await createUser(database, username, PASSWORD);
    const rows = await database.transaction((tx) =>
      tx.query<{ name: string; id: string }>(
        `SELECT a.name, a.id
           FROM accounts a JOIN users u ON u.id = a.user_id
          WHERE u.username = $1
         UNION ALL
         SELECT s.kind || ':' || s.name, s.id
           FROM subcategories s JOIN users u ON u.id = s.user_id
          WHERE u.username = $1 AND NOT s.is_other`,
        [username],
      ),
    );
    const user = new SignedInUser(app, new Map(rows.map((row) => [row.name, row.id])));
    await user.signIn(username, PASSWORD);
    return user;
  }

  /** The id of an account such as "SBI", or a subcategory such as "expense:Coffee". */
  idOf(name: string): string {
    const id = this.#idsByName.get(name);
    if (!id) throw new Error(`There is nothing called ${name}`);
    return id;
  }

  coffee(changes: Partial<ExpenseEntry> = {}): ExpenseEntry {
    return {
      ...this.#newEntry(30),
      type: 'expense',
      subcategoryId: this.idOf('expense:Coffee'),
      place: '',
      notes: '',
      companions: [],
      split: null,
      loanId: null,
      otherCategories: [],
      tags: [],
      items: [],
      ...changes,
    };
  }

  /** A coffee somebody bought me. Its value is unknown unless given. */
  treat(giverId: string, changes: Partial<TreatEntry> = {}): TreatEntry {
    const { id, version, happenedAt, description } = this.#newEntry(0);
    return {
      ...{ id, version, happenedAt, description },
      type: 'treat',
      amount: null,
      giverId,
      subcategoryId: this.idOf('expense:Coffee'),
      place: '',
      notes: '',
      ...changes,
    };
  }

  salary(changes: Partial<MoneyInEntry> = {}): MoneyInEntry {
    return {
      ...this.#newEntry(50_000),
      type: 'money_in',
      subcategoryId: this.idOf('money_in:Salary'),
      receivedFrom: '',
      notes: '',
      ...changes,
    };
  }

  savings(changes: Partial<SavingsEntry> = {}): SavingsEntry {
    return {
      ...this.#newEntry(5000),
      type: 'savings',
      direction: 'add',
      how: 'in_place',
      subcategoryId: this.idOf('savings:Emergency Fund'),
      toAccountId: null,
      ...changes,
    };
  }

  cashWithdrawal(changes: Partial<TransferEntry> = {}): TransferEntry {
    return {
      ...this.#newEntry(2000),
      type: 'transfer',
      toAccountId: this.idOf('Cash'),
      ...changes,
    };
  }

  /** Adds a person and returns their id. */
  async addPerson(name: string): Promise<string> {
    const id = randomUUID();
    const response = await this.request('PUT', '/api/people', { id, name });
    if (!response.ok) throw new Error(`Could not add: ${await response.text()}`);
    return id;
  }

  async save<SavedEntry extends Entry>(entry: SavedEntry): Promise<SavedEntry> {
    const response = await this.request('PUT', '/api/entries', entry);
    if (!response.ok) throw new Error(`Could not save: ${await response.text()}`);
    return (await response.json()) as SavedEntry;
  }

  #newEntry(amount: number) {
    return {
      id: randomUUID(),
      version: 0,
      happenedAt: '2026-01-31T23:30:00',
      amount,
      accountId: this.idOf('SBI'),
      description: '',
    };
  }
}
