import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LoggerModule as PinoLoggerModule } from 'nestjs-pino';

@Module({
  imports: [
    PinoLoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        pinoHttp: {
          level: config.get<string>('LOG_LEVEL', 'info'),
          redact: {
            paths: [
              'req.headers.authorization',
              'req.headers.cookie',
              'req.body.password',
              'req.body.token',
              'req.body.guestToken',
              '*.password',
              '*.passwordHash',
              '*.guestToken',
              '*.guestTokenHash',
            ],
            censor: '[REDACTED]',
          },
          genReqId: (req) =>
            (req as unknown as { requestId?: string }).requestId ??
            (req.headers['x-request-id'] as string) ??
            undefined,
          customProps: (req) => ({
            correlationId:
              (req as unknown as { requestId?: string }).requestId ??
              req.headers['x-request-id'],
          }),
        },
      }),
    }),
  ],
  exports: [PinoLoggerModule],
})
export class AppLoggerModule {}
