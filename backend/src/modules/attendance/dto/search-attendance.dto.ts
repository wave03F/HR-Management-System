import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsIn, IsOptional, IsString } from 'class-validator';
import { PaginationDto } from '../../../common/dto/pagination.dto';

export class SearchAttendanceDto extends PaginationDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  employeeId?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  departmentId?: string;

  @ApiPropertyOptional()
  @IsDateString()
  @IsOptional()
  dateFrom?: string;

  @ApiPropertyOptional()
  @IsDateString()
  @IsOptional()
  dateTo?: string;

  @ApiPropertyOptional({ enum: ['PRESENT', 'ABSENT', 'LATE', 'EARLY_LEAVE', 'LEAVE', 'HOLIDAY', 'OFF_DAY'] })
  @IsString()
  @IsOptional()
  @IsIn(['PRESENT', 'ABSENT', 'LATE', 'EARLY_LEAVE', 'LEAVE', 'HOLIDAY', 'OFF_DAY'])
  status?: string;

  @ApiPropertyOptional({ description: 'Filter by anomaly type' })
  @IsString()
  @IsOptional()
  anomaly?: string;
}
