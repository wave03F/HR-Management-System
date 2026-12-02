import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { ReportsService } from './reports.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../rbac/guards/permissions.guard';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { CurrentUser, CurrentUserPayload } from '../../common/decorators/current-user.decorator';

@ApiTags('Reports')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('employees')
  @ApiOperation({ summary: 'Generate employee report' })
  @ApiQuery({ name: 'departmentId', required: false })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'hireDateFrom', required: false })
  @ApiQuery({ name: 'hireDateTo', required: false })
  @Permissions('report:read')
  async employeeReport(
    @CurrentUser() user: CurrentUserPayload,
    @Query('departmentId') departmentId?: string,
    @Query('status') status?: string,
    @Query('hireDateFrom') hireDateFrom?: string,
    @Query('hireDateTo') hireDateTo?: string,
  ) {
    return this.reportsService.employeeReport(user, { departmentId, status, hireDateFrom, hireDateTo });
  }

  @Get('leave')
  @ApiOperation({ summary: 'Generate leave report' })
  @ApiQuery({ name: 'year', required: false })
  @ApiQuery({ name: 'departmentId', required: false })
  @ApiQuery({ name: 'leaveTypeId', required: false })
  @ApiQuery({ name: 'status', required: false })
  @Permissions('report:read')
  async leaveReport(
    @CurrentUser() user: CurrentUserPayload,
    @Query('year') year?: number,
    @Query('departmentId') departmentId?: string,
    @Query('leaveTypeId') leaveTypeId?: string,
    @Query('status') status?: string,
  ) {
    return this.reportsService.leaveReport(user, { year, departmentId, leaveTypeId, status });
  }

  @Get('attendance')
  @ApiOperation({ summary: 'Generate attendance report' })
  @ApiQuery({ name: 'dateFrom', required: true })
  @ApiQuery({ name: 'dateTo', required: true })
  @ApiQuery({ name: 'departmentId', required: false })
  @ApiQuery({ name: 'employeeId', required: false })
  @Permissions('report:read')
  async attendanceReport(
    @CurrentUser() user: CurrentUserPayload,
    @Query('dateFrom') dateFrom: string,
    @Query('dateTo') dateTo: string,
    @Query('departmentId') departmentId?: string,
    @Query('employeeId') employeeId?: string,
  ) {
    return this.reportsService.attendanceReport(user, { dateFrom, dateTo, departmentId, employeeId });
  }
}
