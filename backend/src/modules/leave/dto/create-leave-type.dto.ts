import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class CreateLeaveTypeDto {
  @ApiProperty({ example: 'ANNUAL' })
  @IsString()
  @IsNotEmpty()
  code: string;

  @ApiProperty({ example: 'Annual Leave' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional({ enum: ['DAY', 'HOUR'], default: 'DAY' })
  @IsString()
  @IsOptional()
  @IsIn(['DAY', 'HOUR'])
  unit?: string;

  @ApiPropertyOptional({ example: 6 })
  @IsNumber()
  @IsOptional()
  @Min(0)
  maxDaysPerYear?: number;

  @ApiPropertyOptional({ default: false })
  @IsBoolean()
  @IsOptional()
  allowNegative?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsBoolean()
  @IsOptional()
  requiresDocument?: boolean;

  @ApiPropertyOptional({ example: 3, description: 'Min consecutive days that require document' })
  @IsInt()
  @IsOptional()
  @Min(1)
  minDaysForDoc?: number;

  @ApiPropertyOptional({ default: true })
  @IsBoolean()
  @IsOptional()
  allowHalfDay?: boolean;

  @ApiPropertyOptional()
  @IsDateString()
  @IsOptional()
  effectiveFrom?: string;

  @ApiPropertyOptional()
  @IsDateString()
  @IsOptional()
  effectiveTo?: string;
}

export class UpdateLeaveTypeDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  name?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional()
  @IsNumber()
  @IsOptional()
  @Min(0)
  maxDaysPerYear?: number;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  allowNegative?: boolean;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  requiresDocument?: boolean;

  @ApiPropertyOptional()
  @IsInt()
  @IsOptional()
  @Min(1)
  minDaysForDoc?: number;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  allowHalfDay?: boolean;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
