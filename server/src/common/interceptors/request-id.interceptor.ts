import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import type { Request, Response } from 'express';
import { Observable } from 'rxjs';

@Injectable()
export class RequestIdInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() === 'http') {
      const http = context.switchToHttp();
      const req = http.getRequest<Request & { requestId?: string }>();
      const res = http.getResponse<Response>();

      const incoming = req.headers['x-request-id'];
      const requestId =
        typeof incoming === 'string' && incoming.trim().length > 0
          ? incoming.trim().slice(0, 64)
          : randomUUID();

      req.requestId = requestId;
      res.setHeader('x-request-id', requestId);
    }
    return next.handle();
  }
}
