import { IsBoolean } from 'class-validator';

export class ReadyRoomDto {
  @IsBoolean()
  ready: boolean;
}
