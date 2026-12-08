import { Transform } from 'class-transformer';
import { IsString, Length, Matches } from 'class-validator';

export class CreateGuestDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(1, 24, {
    message: 'displayName must be between 1 and 24 characters',
  })
  @Matches(/^[\p{L}\p{N}_\-. ]+$/u, {
    message:
      'displayName may only contain letters, numbers, spaces, underscores, hyphens, and dots',
  })
  displayName: string;
}
