import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsNumber, IsString } from 'class-validator';

export class AdjustBalanceDto {
  @ApiProperty({ description: 'Employee ID' })
  @IsString()
  @IsNotEmpty()
  employeeId: string;

  @ApiProperty({ description: 'Leave type ID' })
  @IsString()
  @IsNotEmpty()
  leaveTypeId: string;

  @ApiProperty({ example: 2, description: 'Amount to adjust (positive or negative)' })
  @IsNumber()
  @IsNotEmpty()
  amount: number;

  @ApiProperty({ example: 'Manual adjustment per HR approval' })
  @IsString()
  @IsNotEmpty()
  description: string;

  @ApiProperty({ example: 'HR-2024-001', description: 'Reference document or approval number' })
  @IsString()
  @IsNotEmpty()
  reference: string;
}
