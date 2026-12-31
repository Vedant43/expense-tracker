import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { createApp } from './app.ts';
import { getClientAddress } from './clientAddress.ts';
import { connectToDatabase } from './database/connection.ts';
import { migrate } from './database/migrate.ts';

const port = Number(process.env.PORT ?? 3000);
const hostname = process.env.HOST ?? '127.0.0.1';

/** Created by `npm run build`. */
const WEB_FOLDER = fileURLToPath(new URL('../../dist/', import.meta.url));

const database = connectToDatabase();
await migrate(database);

const app = createApp({
  database,
  getClientAddress: (c) => getClientAddress(c, process.env.TRUSTED_PROXY),
});

// Any address that is not a file opens the app, which decides what to show.
app.use(serveStatic({ root: WEB_FOLDER }));
app.get('*', async (c) => c.html(await readFile(`${WEB_FOLDER}index.html`, 'utf8')));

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
