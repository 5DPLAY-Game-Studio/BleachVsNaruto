import {
  CanActivate,
  ExecutionContext,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthenticatedGuest } from '../decorators/current-guest.decorator';
import { ErrorCode } from '../enums/error-code.enum';
import { AppException } from '../exceptions/app.exception';
import { GuestService } from '../../modules/guest/guest.service';

@Injectable()
export class GuestAuthGuard implements CanActivate {
  constructor(private readonly guestService: GuestService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context
      .switchToHttp()
      .getRequest<Request & { guest?: AuthenticatedGuest }>();

    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      throw new AppException({
        code: ErrorCode.INVALID_SESSION,
        message: 'Missing or invalid authorization token',
        statusCode: HttpStatus.UNAUTHORIZED,
        retryable: false,
      });
    }

    const rawToken = header.slice('Bearer '.length).trim();
    if (!rawToken) {
      throw new AppException({
        code: ErrorCode.INVALID_SESSION,
        message: 'Empty authorization token',
        statusCode: HttpStatus.UNAUTHORIZED,
        retryable: false,
      });
    }

    const guest = await this.guestService.validateToken(rawToken);
    if (!guest) {
      throw new AppException({
        code: ErrorCode.INVALID_SESSION,
        message: 'Guest session is invalid or expired',
        statusCode: HttpStatus.UNAUTHORIZED,
        retryable: false,
      });
    }

    req.guest = guest;
    return true;
  }
}
