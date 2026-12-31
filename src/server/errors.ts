import type { ErrorHandler } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { ApiProblem, OverpaymentQuestion } from '../shared/api.ts';

type ErrorStatus = 400 | 401 | 403 | 404 | 409 | 429;

/** A problem the user can act on. The message is shown in the app. */
export class RequestError extends Error {
  readonly status: ErrorStatus;
  readonly code: string;
  readonly field: string | undefined;
  readonly overpayments: OverpaymentQuestion[] | undefined;

  constructor(
    status: ErrorStatus,
    code: string,
    message: string,
    field?: string,
    overpayments?: OverpaymentQuestion[],
  ) {
    super(message);
    this.name = 'RequestError';
    this.status = status;
    this.code = code;
    this.field = field;
    this.overpayments = overpayments;
  }
}

export const notFound = () => new RequestError(404, 'NOT_FOUND', 'There is nothing here.');

/** Turns every error into an ApiProblem, without revealing unexpected details. */
export const handleError: ErrorHandler = (error, c) => {
  if (error instanceof RequestError) {
    const problem: ApiProblem = { code: error.code, message: error.message };
    if (error.field) problem.field = error.field;
    if (error.overpayments) problem.overpayments = error.overpayments;
    return c.json(problem, error.status);
  }
  if (error instanceof HTTPException) {
    const problem: ApiProblem = { code: 'REFUSED', message: 'The request was refused.' };
    return c.json(problem, error.status);
  }
  if (error instanceof SyntaxError) {
    const problem: ApiProblem = { code: 'INVALID', message: 'The request could not be read.' };
    return c.json(problem, 400);
  }

  console.error(error);
  const problem: ApiProblem = {
    code: 'SERVER_ERROR',
    message: 'Something went wrong on the server. Try again.',
  };
  return c.json(problem, 500);
};
