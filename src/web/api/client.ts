import type { ApiProblem, OverpaymentQuestion } from '../../shared/api.ts';

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';

/** A request that failed. The message can be shown as it is. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly field: string | undefined;
  readonly overpayments: OverpaymentQuestion[] | undefined;

  constructor(status: number, problem: ApiProblem) {
    super(problem.message);
    this.name = 'ApiError';
    this.status = status;
    this.code = problem.code;
    this.field = problem.field;
    this.overpayments = problem.overpayments;
  }
}

const UNREACHABLE: ApiProblem = {
  code: 'UNREACHABLE',
  message: "Couldn't reach the server. Check your connection and try again.",
};
const UNREADABLE: ApiProblem = {
  code: 'UNREADABLE',
  message: 'The server is not responding properly. Try again shortly.',
};

export async function callApi<Result = void>(
  method: Method,
  path: string,
  body?: unknown,
): Promise<Result> {
  const response = await send(method, path, body);
  if (!response.ok) throw new ApiError(response.status, await readProblem(response));
  if (response.status === 204) return undefined as Result;
  return (await response.json()) as Result;
}

async function send(method: Method, path: string, body: unknown): Promise<Response> {
  const options: RequestInit = {
    method,
    headers: {
      'Content-Type': 'application/json',
      'X-Hisaab': '1',
      'X-Time-Zone': Intl.DateTimeFormat().resolvedOptions().timeZone,
    },
  };
  if (body !== undefined) options.body = JSON.stringify(body);

  try {
    return await fetch(`/api${path}`, options);
  } catch {
    throw new ApiError(0, UNREACHABLE);
  }
}

async function readProblem(response: Response): Promise<ApiProblem> {
  try {
    return (await response.json()) as ApiProblem;
  } catch {
    return UNREADABLE;
  }
}
