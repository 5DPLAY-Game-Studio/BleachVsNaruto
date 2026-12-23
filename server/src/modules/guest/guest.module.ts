import { Global, Module } from '@nestjs/common';
import { GuestAuthGuard } from '../../common/guards/guest-auth.guard';
import { GuestController } from './guest.controller';
import { GuestService } from './guest.service';

@Global()
@Module({
  controllers: [GuestController],
  providers: [GuestService, GuestAuthGuard],
  exports: [GuestService, GuestAuthGuard],
})
export class GuestModule {}
