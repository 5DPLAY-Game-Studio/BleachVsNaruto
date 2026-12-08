import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export interface AuthenticatedGuest {
  id: string;
  displayName: string;
  tokenHash: string;
}

export const CurrentGuest = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedGuest => {
    const request = ctx
      .switchToHttp()
      .getRequest<{ guest?: AuthenticatedGuest }>();
    return request.guest as AuthenticatedGuest;
  },
);
