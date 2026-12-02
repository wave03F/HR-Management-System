import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Min } from 'class-validator';

export class ChangeStatusDto {
  @ApiProperty({
    enum: ['ACTIVE', 'SUSPENDED', 'TERMINATED'],
    example: 'ACTIVE',
  })
  @IsString()
  @IsNotEmpty()
  @IsIn(['PENDING', 'ACTIVE', 'SUSPENDED', 'TERMINATED'])
  newStatus: string;

  @ApiProperty({ example: '2024-06-01' })
  @IsDateString()
  @IsNotEmpty()
  effectiveDate: string;

  @ApiPropertyOptional({ example: 'Promotion start date' })
  @IsString()
  @IsOptional()
  reason?: string;

  @ApiProperty({ description: 'Optimistic concurrency version' })
  @IsInt()
  @Min(1)
  @IsNotEmpty()
  version: number;
}
