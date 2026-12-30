/** Brings the database up to date: npm run migrate */
import { connectToDatabase } from '../database/connection.ts';
import { migrate } from '../database/migrate.ts';

const database = connectToDatabase();
try {
  const applied = await migrate(database);
  console.log(
    applied.length > 0 ? `Applied: ${applied.join(', ')}` : 'The database is already up to date.',
  );
} finally {
  await database.close();
}
