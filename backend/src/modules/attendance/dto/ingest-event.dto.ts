import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsIn, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class IngestAttendanceEventDto {
  @ApiPropertyOptional({ description: 'Employee ID (if known)' })
  @IsString()
  @IsOptional()
  employeeId?: string;

  @ApiProperty({ enum: ['WEB', 'FILE_IMPORT', 'DEVICE', 'API'] })
  @IsString()
  @IsNotEmpty()
  @IsIn(['WEB', 'FILE_IMPORT', 'DEVICE', 'API'])
  sourceType: string;

  @ApiProperty({ description: 'Unique identifier from source system' })
  @IsString()
  @IsNotEmpty()
  sourceId: string;

  @ApiProperty({ enum: ['CLOCK_IN', 'CLOCK_OUT', 'BREAK_START', 'BREAK_END'] })
  @IsString()
  @IsNotEmpty()
  @IsIn(['CLOCK_IN', 'CLOCK_OUT', 'BREAK_START', 'BREAK_END'])
  eventType: string;

  @ApiProperty({ example: '2024-07-15T09:02:30+07:00' })
  @IsDateString()
  @IsNotEmpty()
  eventTime: string;

  @ApiPropertyOptional({ default: 'Asia/Bangkok' })
  @IsString()
  @IsOptional()
  timezone?: string;

  @ApiPropertyOptional({ description: 'Additional metadata from source' })
  @IsOptional()
  metadata?: Record<string, any>;
}

export class BatchIngestDto {
  @ApiProperty({ type: [IngestAttendanceEventDto] })
  events: IngestAttendanceEventDto[];
}
