import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
} from 'class-validator';

export class CreateLeaveRequestDto {
  @ApiProperty({ description: 'Leave type ID' })
  @IsString()
  @IsNotEmpty()
  leaveTypeId: string;

  @ApiProperty({ example: '2024-07-01' })
  @IsDateString()
  @IsNotEmpty()
  startDate: string;

  @ApiProperty({ example: '2024-07-03' })
  @IsDateString()
  @IsNotEmpty()
  endDate: string;

  @ApiPropertyOptional({ default: false })
  @IsBoolean()
  @IsOptional()
  isHalfDay?: boolean;

  @ApiPropertyOptional({ enum: ['MORNING', 'AFTERNOON'] })
  @IsString()
  @IsOptional()
  @IsIn(['MORNING', 'AFTERNOON'])
  halfDayPeriod?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  reason?: string;
}

export class SubmitLeaveRequestDto {
  // Empty body - just triggers the state change from DRAFT to PENDING_APPROVAL
}

export class ApproveLeaveRequestDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  comment?: string;
}

export class RejectLeaveRequestDto {
  @ApiProperty({ description: 'Reason for rejection (required)' })
  @IsString()
  @IsNotEmpty()
  comment: string;
}

export class CancelLeaveRequestDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  reason?: string;
}
