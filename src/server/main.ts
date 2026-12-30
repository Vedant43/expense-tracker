import { serve } from '@hono/node-server';
import { getConnInfo } from '@hono/node-server/conninfo';
import { createApp } from './app.ts';
import { connectToDatabase } from './database/connection.ts';
import { migrate } from './database/migrate.ts';

const port = Number(process.env.PORT ?? 3000);
const hostname = process.env.HOST ?? '127.0.0.1';

const database = connectToDatabase();
await migrate(database);

const app = createApp({
  database,
  getClientAddress: (c) => getConnInfo(c).remote.address ?? '',
});

const server = serve({ fetch: app.fetch, port, hostname }, () => {
  console.log(`Hisaab is running at http://${hostname}:${port}`);
});

function shutDown() {
  server.close(() => {
    void database.close().then(() => process.exit(0));
  });
}
process.once('SIGINT', shutDown);
process.once('SIGTERM', shutDown);
