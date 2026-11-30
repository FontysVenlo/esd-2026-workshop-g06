/**
 * An error that carries everything needed to answer with HTTP: a status code,
 * a short machine-readable code for the JSON body, and a message for humans.
 *
 * Throwing one of these from a handler is the normal way to report a failure;
 * `onError` in index.ts turns it into the response.
 */
export class HttpError extends Error {
  readonly status: number
  readonly code: string

  constructor(
    status: number,
    code: string,
    message: string,
    options?: { cause?: unknown },
  ) {
    super(message, options)
    this.name = "HttpError"
    this.status = status
    this.code = code
  }
}
