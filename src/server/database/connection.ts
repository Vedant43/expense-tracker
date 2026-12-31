import pg from 'pg';

/** Runs queries inside one transaction. */
export interface Transaction {
  query<Row = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<Row[]>;
  /** Runs several statements at once, without parameters. Only for our own SQL files. */
  execute(sql: string): Promise<void>;
}

export interface Database {
  /** Everything inside succeeds together, or nothing is saved. */
  transaction<Result>(work: (tx: Transaction) => Promise<Result>): Promise<Result>;
  close(): Promise<void>;
}

const LOCAL_DATABASE: pg.PoolConfig = { host: '/var/run/postgresql', database: 'hisaab' };
const DUPLICATE_KEY = '23505';
const STILL_IN_USE = '23503';

// PostgreSQL sends bigint as text because it can exceed what JavaScript holds
// exactly. Our amounts are capped far below that, so numbers are safe.
pg.types.setTypeParser(pg.types.builtins.INT8, Number);

/** Without DATABASE_URL, connects to the `hisaab` database on this computer. */
export function connectToDatabase(url = process.env.DATABASE_URL): Database {
  const pool = new pg.Pool(url ? { connectionString: url } : LOCAL_DATABASE);
  pool.on('error', (error) => {
    console.error('An idle database connection failed:', error.message);
  });

  return {
    async transaction(work) {
      const client = await pool.connect();
      let connectionError: Error | undefined;
      try {
        await client.query('BEGIN');
        const result = await work(asTransaction(client));
        await client.query('COMMIT');
        return result;
      } catch (error) {
        await client.query('ROLLBACK').catch((rollbackError: Error) => {
          connectionError = rollbackError;
        });
        throw error;
      } finally {
        // Passing an error removes the broken connection from the pool.
        client.release(connectionError);
      }
    },
    close: () => pool.end(),
  };
}

function asTransaction(client: pg.PoolClient): Transaction {
  return {
    async query<Row>(sql: string, params?: unknown[]) {
      const result = await client.query(sql, params);
      return result.rows as Row[];
    },
    async execute(sql) {
      await client.query(sql);
    },
  };
}

/** Runs queries as one signed-in user. The database hides everyone else's rows. */
export function runAsUser<Result>(
  database: Database,
  userId: string,
  work: (tx: Transaction) => Promise<Result>,
): Promise<Result> {
  return database.transaction(async (tx) => {
    await tx.execute('SET LOCAL ROLE hisaab_app');
    await tx.query("SELECT set_config('app.user_id', $1, true)", [userId]);
    return work(tx);
  });
}

export const isDuplicateKeyError = (error: unknown) => hasCode(error, DUPLICATE_KEY);

/** Something else still refers to the deleted row. */
export const isStillInUseError = (error: unknown) => hasCode(error, STILL_IN_USE);

function hasCode(error: unknown, code: string): boolean {
  return error instanceof Error && 'code' in error && error.code === code;
}
