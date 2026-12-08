import { IsOptional, IsString, Length } from 'class-validator';

export class JoinRoomDto {
  @IsOptional()
  @IsString()
  @Length(1, 32)
  password?: string;
}
