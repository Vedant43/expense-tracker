/**
 * Adds a user or resets a password, from the server's own terminal:
 *   npm run user add <name>
 *   npm run user reset <name>
 */
import { MIN_PASSWORD_LENGTH } from '../auth/passwords.ts';
import { createUser, resetPassword } from '../auth/users.ts';
import { connectToDatabase, isDuplicateKeyError } from '../database/connection.ts';
import { migrate } from '../database/migrate.ts';
import { readHiddenLines } from './readHiddenLines.ts';

async function askForNewPassword(): Promise<string> {
  const [password, repeated] = await readHiddenLines([
    `Password, at least ${MIN_PASSWORD_LENGTH} characters (hidden while you type): `,
    'Same password again: ',
  ]);
  if (!password || password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`Use at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
  if (password !== repeated) throw new Error('The two passwords do not match.');
  return password;
}

async function main(action: string | undefined, name: string | undefined) {
  if ((action !== 'add' && action !== 'reset') || !name?.trim()) {
    throw new Error('Use: npm run user add <name>   or   npm run user reset <name>');
  }

  const database = connectToDatabase();
  try {
    await migrate(database);
    const password = await askForNewPassword();
    if (action === 'add') {
      await createUser(database, name, password);
      console.log(`Added ${name}.`);
      return;
    }
    const wasReset = await resetPassword(database, name, password);
    if (!wasReset) throw new Error(`There is no user called ${name}.`);
    console.log(`Password changed. ${name} is signed out on every device.`);
  } catch (error) {
    if (isDuplicateKeyError(error))
      throw new Error(`There is already a user called ${name}.`, { cause: error });
    throw error;
  } finally {
    await database.close();
  }
}

try {
  await main(process.argv[2], process.argv[3]);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
