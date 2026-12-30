/** The shapes the server and the screens exchange. */

export interface ApiProblem {
  code: string;
  /** Written for the person using the app. */
  message: string;
  /** The form field the problem is about, when there is one. */
  field?: string;
}
