import { Hono, type MiddlewareHandler } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { secureHeaders } from 'hono/secure-headers';
import {
  createAuthRoutes,
  requireSignIn,
  type GetClientAddress,
  type SignedInEnv,
} from './auth/routes.ts';
import type { Database } from './database/connection.ts';
import { createEntryRoutes } from './entries/routes.ts';
import { handleError, notFound, RequestError } from './errors.ts';
import { readLocalTime, type LocalTimeEnv } from './localTime.ts';
import { createListRoutes } from './lists/routes.ts';
import { createLoanRoutes } from './loans/routes.ts';
import { createOverviewRoutes } from './overview/routes.ts';
import { createPeopleRoutes } from './people/routes.ts';
import { createRefundRoutes } from './refunds/routes.ts';
import { createSettlementRoutes } from './settlements/routes.ts';

const MAX_REQUEST_BYTES = 64 * 1024;

interface AppOptions {
  database: Database;
  getClientAddress?: GetClientAddress;
}

export function createApp({ database, getClientAddress = () => '' }: AppOptions) {
  const app = new Hono();
  app.onError(handleError);
  app.use(
    secureHeaders({
      contentSecurityPolicy: {
        defaultSrc: ["'self'"],
        imgSrc: ["'self'", 'data:'],
        objectSrc: ["'none'"],
        baseUri: ["'none'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
      },
    }),
  );

  app.use('/api/*', bodyLimit({ maxSize: MAX_REQUEST_BYTES }), preventCaching, requireAppHeader);
  app.route('/api', createAuthRoutes(database, getClientAddress));
  app.route('/api', createSignedInRoutes(database));
  return app;
}

function createSignedInRoutes(database: Database) {
  const routes = new Hono<SignedInEnv & LocalTimeEnv>();
  routes.use(requireSignIn(database), readLocalTime);
  routes.get('/me', (c) => c.json({ username: c.get('user').username }));
  routes.route('/', createOverviewRoutes(database));
  routes.route('/entries', createEntryRoutes(database));
  routes.route('/lists', createListRoutes(database));
  routes.route('/loans', createLoanRoutes(database));
  routes.route('/people', createPeopleRoutes(database));
  routes.route('/refunds', createRefundRoutes(database));
  routes.route('/settlements', createSettlementRoutes(database));
  routes.all('*', () => {
    throw notFound();
  });
  return routes;
}

const preventCaching: MiddlewareHandler = async (c, next) => {
  await next();
  c.header('Cache-Control', 'no-store');
};

/** Other websites cannot add this header, so they cannot act as a signed-in user. */
const requireAppHeader: MiddlewareHandler = async (c, next) => {
  if (c.req.method !== 'GET' && c.req.header('X-Hisaab') !== '1') {
    throw new RequestError(403, 'REFUSED', 'This request did not come from the app.');
  }
  await next();
};
