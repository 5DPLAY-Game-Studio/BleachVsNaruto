import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import type { Request, Response } from 'express';
import { ErrorCode } from '../enums/error-code.enum';
import { AppException } from '../exceptions/app.exception';

export interface StandardErrorResponse {
  success: false;
  error: {
    code: ErrorCode;
    message: string;
    retryable: boolean;
  };
  requestId: string;
}

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request & { requestId?: string }>();
    const requestId =
      request?.requestId ??
      (request?.headers?.['x-request-id'] as string | undefined) ??
      randomUUID();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = ErrorCode.INTERNAL_ERROR;
    let message = 'An unexpected server error occurred';
    let retryable = true;

    if (exception instanceof AppException) {
      status = exception.getStatus();
      code = exception.code;
      message = exception.message;
      retryable = exception.retryable;
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse();
      const extracted =
        typeof res === 'string'
          ? res
          : Array.isArray((res as Record<string, unknown>).message)
            ? ((res as Record<string, unknown>).message as string[]).join('; ')
            : ((res as Record<string, unknown>).message as string | undefined) ??
              exception.message;

      message = extracted;
      retryable = status >= 500 || status === HttpStatus.TOO_MANY_REQUESTS;
      code = this.mapHttpStatusToCode(status);
    } else {
      this.logger.error(
        {
          event: 'UNHANDLED_EXCEPTION',
          requestId,
          path: request?.url,
          method: request?.method,
          err: exception instanceof Error ? exception.message : String(exception),
        },
        exception instanceof Error ? exception.stack : undefined,
      );
    }

    const body: StandardErrorResponse = {
      success: false,
      error: {
        code,
        message,
        retryable,
      },
      requestId,
    };

    response.setHeader('x-request-id', requestId);
    response.status(status).json(body);
  }

  private mapHttpStatusToCode(status: number): ErrorCode {
    switch (status) {
      case HttpStatus.BAD_REQUEST:
        return ErrorCode.VALIDATION_ERROR;
      case HttpStatus.UNAUTHORIZED:
      case HttpStatus.FORBIDDEN:
        return ErrorCode.INVALID_SESSION;
      case HttpStatus.TOO_MANY_REQUESTS:
        return ErrorCode.RATE_LIMITED;
      case HttpStatus.SERVICE_UNAVAILABLE:
        return ErrorCode.SERVER_UNAVAILABLE;
      default:
        return ErrorCode.INTERNAL_ERROR;
    }
  }
}
