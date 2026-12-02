import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateAdjustmentDto {
  @ApiProperty({ description: 'Attendance record ID' })
  @IsString()
  @IsNotEmpty()
  attendanceRecordId: string;

  @ApiProperty({ description: 'Field to adjust (actualIn, actualOut, status)', example: 'actualIn' })
  @IsString()
  @IsNotEmpty()
  fieldName: string;

  @ApiProperty({ example: '2024-07-15T09:00:00+07:00' })
  @IsString()
  @IsNotEmpty()
  newValue: string;

  @ApiProperty({ description: 'Reason for adjustment' })
  @IsString()
  @IsNotEmpty()
  reason: string;

  @ApiPropertyOptional({ description: 'Evidence description or file reference' })
  @IsString()
  @IsOptional()
  evidence?: string;
}

export class ApproveAdjustmentDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  comment?: string;
}

export class RejectAdjustmentDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  comment: string;
}

export class ClosePeriodDto {
  @ApiProperty({ description: 'Period start date' })
  @IsString()
  @IsNotEmpty()
  startDate: string;

  @ApiProperty({ description: 'Period end date' })
  @IsString()
  @IsNotEmpty()
  endDate: string;
}

export class ReopenPeriodDto {
  @ApiProperty({ description: 'Period ID' })
  @IsString()
  @IsNotEmpty()
  periodId: string;

  @ApiProperty({ description: 'Reason for reopening' })
  @IsString()
  @IsNotEmpty()
  reason: string;
}
