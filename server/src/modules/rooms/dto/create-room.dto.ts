import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';
import { RoomVisibility } from '../room.types';

export class CreateRoomDto {
  @IsIn(['PUBLIC', 'PRIVATE'])
  visibility: RoomVisibility;

  @ValidateIf((o: CreateRoomDto) => o.visibility === 'PRIVATE')
  @IsString()
  @Length(4, 32, {
    message: 'Private room password must be between 4 and 32 characters',
  })
  password?: string;

  @IsOptional()
  @IsInt()
  @Min(2)
  @Max(2)
  maxPlayers?: 2 = 2;
}
