import { PGlite } from '@electric-sql/pglite';
import pg from 'pg';
import { connectToDatabase, type Database } from '../../src/server/database/connection.ts';

/**
 * Opens an empty database for one test file. Uses PGlite, unless
 * TEST_DATABASE_URL is set (see scripts/with-postgres.sh).
 */
export async function openTestDatabase(): Promise<Database> {
  if (process.env.TEST_DATABASE_URL) return openOnServer(process.env.TEST_DATABASE_URL);

  const pglite = await PGlite.create();
  return {
    async transaction(work) {
      return pglite.transaction((tx) =>
        work({
          async query<Row>(sql: string, params?: unknown[]) {
            const result = await tx.query<Row>(sql, params);
            return result.rows;
          },
          async execute(sql) {
            await tx.exec(sql);
          },
        }),
      );
    },
    close: () => pglite.close(),
  };
}

/** Each test file gets its own database, owned by an ordinary role like the real one. */
async function openOnServer(adminUrl: string): Promise<Database> {
  const name = `test_${crypto.randomUUID().replaceAll('-', '')}`;
  const admin = new pg.Client({ connectionString: adminUrl });
  await admin.connect();
  await admin.query(`CREATE DATABASE ${name} OWNER tester`);
  await admin.end();

  const url = new URL(adminUrl);
  url.username = 'tester';
  url.pathname = name;
  return connectToDatabase(url.href);
}
