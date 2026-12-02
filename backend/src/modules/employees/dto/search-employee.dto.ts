import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsIn, IsOptional, IsString } from 'class-validator';
import { PaginationDto } from '../../../common/dto/pagination.dto';

export class SearchEmployeeDto extends PaginationDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  search?: string; // search by name or code

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  employeeCode?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  departmentId?: string;

  @ApiPropertyOptional({ enum: ['PENDING', 'ACTIVE', 'SUSPENDED', 'TERMINATED'] })
  @IsString()
  @IsOptional()
  @IsIn(['PENDING', 'ACTIVE', 'SUSPENDED', 'TERMINATED'])
  status?: string;

  @ApiPropertyOptional()
  @IsDateString()
  @IsOptional()
  hireDateFrom?: string;

  @ApiPropertyOptional()
  @IsDateString()
  @IsOptional()
  hireDateTo?: string;

  @ApiPropertyOptional({
    enum: ['employeeCode', 'firstName', 'lastName', 'hireDate', 'createdAt'],
    default: 'createdAt',
  })
  @IsString()
  @IsOptional()
  sortBy?: string = 'createdAt';

  @ApiPropertyOptional({ enum: ['asc', 'desc'], default: 'desc' })
  @IsString()
  @IsOptional()
  @IsIn(['asc', 'desc'])
  sortOrder?: 'asc' | 'desc' = 'desc';
}
