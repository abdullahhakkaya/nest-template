export enum AppErrorCode {
  INVALID_REQUEST = 'INVALID_REQUEST',
  INVALID_CREDENTIALS = 'INVALID_CREDENTIALS',
  INVALID_TOKEN = 'INVALID_TOKEN',
  AUTH_REQUIRED = 'AUTH_REQUIRED',
  ACCESS_DENIED = 'ACCESS_DENIED',
  RATE_LIMITED = 'RATE_LIMITED',
  INTERNAL = 'INTERNAL',
}

export class AppError extends Error {
  constructor(
    public readonly code: AppErrorCode,
    message?: string,
    public readonly statusCode = 500,
    public readonly context?: Record<string, unknown>,
  ) {
    super(message ?? code);
    this.name = 'AppError';
  }
}
