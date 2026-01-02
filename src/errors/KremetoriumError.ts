export type KremetoriumErrorCode =
  | 'INVALID_ARGUMENT'
  | 'RPC_ERROR'
  | 'NOT_FOUND'
  | 'UNSUPPORTED'
  | 'INVARIANT_VIOLATION';

type KremetoriumErrorDetails = Record<string, unknown>;

export class KremetoriumError extends Error {
  public readonly code: KremetoriumErrorCode;
  public readonly details: KremetoriumErrorDetails | undefined;
  public readonly cause: unknown;

  constructor(
    code: KremetoriumErrorCode,
    message: string,
    options?: { cause?: unknown; details?: KremetoriumErrorDetails }
  ) {
    super(message);
    this.name = 'KremetoriumError';
    this.code = code;
    this.cause = options?.cause;
    this.details = options?.details;
  }

  static invalidArgument(message: string, details?: KremetoriumErrorDetails): KremetoriumError {
    return new KremetoriumError(
      'INVALID_ARGUMENT',
      message,
      details ? { details } : undefined
    );
  }

  static notFound(message: string, details?: KremetoriumErrorDetails): KremetoriumError {
    return new KremetoriumError('NOT_FOUND', message, details ? { details } : undefined);
  }

  static rpc(message: string, cause: unknown, details?: KremetoriumErrorDetails): KremetoriumError {
    return new KremetoriumError('RPC_ERROR', message, details ? { cause, details } : { cause });
  }

  static invariant(message: string, details?: KremetoriumErrorDetails): KremetoriumError {
    return new KremetoriumError(
      'INVARIANT_VIOLATION',
      message,
      details ? { details } : undefined
    );
  }

  static unsupported(message: string, details?: KremetoriumErrorDetails): KremetoriumError {
    return new KremetoriumError('UNSUPPORTED', message, details ? { details } : undefined);
  }
}
