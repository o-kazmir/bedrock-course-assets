import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class QuestionDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(2_000)
  question: string;
}
