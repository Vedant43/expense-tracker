import type { ExpenseEntry } from '../../shared/api.ts';
import type { Transaction } from '../database/connection.ts';

/** Uses the spelling a tag already has, so "goa trip" and "Goa trip" stay one tag. */
export async function matchTags(tx: Transaction, tags: string[]): Promise<string[]> {
  if (tags.length === 0) return [];
  const saved = await tx.query<{ name: string }>(
    'SELECT name FROM tags WHERE lower(name) = ANY (SELECT lower(unnest($1::text[])))',
    [tags],
  );
  const spelling = new Map(saved.map(({ name }) => [name.toLowerCase(), name]));
  for (const tag of tags) {
    if (!spelling.has(tag.toLowerCase())) spelling.set(tag.toLowerCase(), tag);
  }
  return [...spelling.values()].sort();
}

/** Links an expense to its tags, and adds the ones that are new. */
export async function saveTags(
  tx: Transaction,
  userId: string,
  { id, tags }: ExpenseEntry,
): Promise<void> {
  await tx.query('DELETE FROM bill_tags WHERE bill_id = $1', [id]);
  if (tags.length === 0) return;
  await tx.query(
    `INSERT INTO tags (user_id, name)
     SELECT $1, name FROM unnest($2::text[]) AS name
      WHERE NOT EXISTS (SELECT 1 FROM tags WHERE tags.name = name.name)`,
    [userId, tags],
  );
  await tx.query(
    `INSERT INTO bill_tags (user_id, bill_id, tag_id)
     SELECT $1, $2, id FROM tags WHERE name = ANY ($3::text[])`,
    [userId, id, tags],
  );
}
