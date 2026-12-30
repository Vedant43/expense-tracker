import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';

/** Asks each question in the terminal without showing what is typed. */
export async function readHiddenLines(questions: string[]): Promise<string[]> {
  const discardOutput = new Writable({
    write(_chunk, _encoding, done) {
      done();
    },
  });
  const input = createInterface({
    input: process.stdin,
    output: discardOutput,
    terminal: process.stdin.isTTY,
  });
  const lines = input[Symbol.asyncIterator]();

  try {
    const answers: string[] = [];
    for (const question of questions) {
      process.stdout.write(question);
      const line = await lines.next();
      process.stdout.write('\n');
      answers.push(line.done ? '' : line.value);
    }
    return answers;
  } finally {
    input.close();
  }
}
