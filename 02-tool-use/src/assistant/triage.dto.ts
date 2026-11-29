import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class TriageDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(2_000)
  message: string;
}
