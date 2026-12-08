import { HttpException, HttpStatus } from '@nestjs/common';
import { ErrorCode } from '../enums/error-code.enum';

export interface AppExceptionOptions {
  code: ErrorCode;
  message: string;
  statusCode?: HttpStatus;
  retryable?: boolean;
}

export class AppException extends HttpException {
  readonly code: ErrorCode;
  readonly retryable: boolean;

  constructor(options: AppExceptionOptions) {
    super(
      {
        code: options.code,
        message: options.message,
        retryable: options.retryable ?? false,
      },
      options.statusCode ?? HttpStatus.BAD_REQUEST,
    );
    this.code = options.code;
    this.retryable = options.retryable ?? false;
  }
}
