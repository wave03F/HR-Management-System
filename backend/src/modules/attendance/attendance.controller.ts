import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { Request } from 'express';
import { AttendanceService } from './attendance.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../rbac/guards/permissions.guard';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { CurrentUser, CurrentUserPayload } from '../../common/decorators/current-user.decorator';
import { IngestAttendanceEventDto, BatchIngestDto } from './dto/ingest-event.dto';
import { CreateAdjustmentDto, ApproveAdjustmentDto, RejectAdjustmentDto, ClosePeriodDto, ReopenPeriodDto } from './dto/create-adjustment.dto';
import { SearchAttendanceDto } from './dto/search-attendance.dto';

@ApiTags('Attendance')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('attendance')
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  // ========== EVENT INGESTION ==========

  @Post('events')
  @ApiOperation({ summary: 'Ingest a single attendance event' })
  @Permissions('attendance:create')
  async ingestEvent(
    @Body() dto: IngestAttendanceEventDto,
    @CurrentUser() user: CurrentUserPayload,
    @Req() req: Request,
  ) {
    return this.attendanceService.ingestEvent(dto, user.userId, (req as any).correlationId);
  }

  @Post('events/batch')
  @ApiOperation({ summary: 'Ingest multiple attendance events' })
  @Permissions('attendance:create')
  async ingestBatch(
    @Body() dto: BatchIngestDto,
    @CurrentUser() user: CurrentUserPayload,
    @Req() req: Request,
  ) {
    return this.attendanceService.ingestBatch(dto.events, user.userId, (req as any).correlationId);
  }

  // ========== RECORDS ==========

  @Get('records')
  @ApiOperation({ summary: 'Search attendance records' })
  @Permissions('attendance:read')
  async searchRecords(
    @Query() dto: SearchAttendanceDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.attendanceService.searchRecords(dto, user);
  }

  @Get('records/my')
  @ApiOperation({ summary: 'Get my attendance records' })
  @ApiQuery({ name: 'dateFrom', required: false })
  @ApiQuery({ name: 'dateTo', required: false })
  @Permissions('attendance:read')
  async getMyRecords(
    @CurrentUser() user: CurrentUserPayload,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.attendanceService.getMyRecords(user, dateFrom, dateTo, page, limit);
  }

  // ========== ADJUSTMENTS ==========

  @Post('adjustments')
  @ApiOperation({ summary: 'Create an attendance adjustment request' })
  @Permissions('attendance:adjust')
  async createAdjustment(
    @Body() dto: CreateAdjustmentDto,
    @CurrentUser() user: CurrentUserPayload,
    @Req() req: Request,
  ) {
    return this.attendanceService.createAdjustment(dto, user, (req as any).correlationId);
  }

  @Post('adjustments/:id/approve')
  @ApiOperation({ summary: 'Approve an attendance adjustment' })
  @Permissions('attendance:approve')
  async approveAdjustment(
    @Param('id') id: string,
    @Body() dto: ApproveAdjustmentDto,
    @CurrentUser() user: CurrentUserPayload,
    @Req() req: Request,
  ) {
    return this.attendanceService.approveAdjustment(id, dto, user, (req as any).correlationId);
  }

  @Post('adjustments/:id/reject')
  @ApiOperation({ summary: 'Reject an attendance adjustment' })
  @Permissions('attendance:approve')
  async rejectAdjustment(
    @Param('id') id: string,
    @Body() dto: RejectAdjustmentDto,
    @CurrentUser() user: CurrentUserPayload,
    @Req() req: Request,
  ) {
    return this.attendanceService.rejectAdjustment(id, dto, user, (req as any).correlationId);
  }

  // ========== PERIOD MANAGEMENT ==========

  @Post('periods/close')
  @ApiOperation({ summary: 'Close an attendance period' })
  @Permissions('attendance:manage')
  async closePeriod(
    @Body() dto: ClosePeriodDto,
    @CurrentUser() user: CurrentUserPayload,
    @Req() req: Request,
  ) {
    return this.attendanceService.closePeriod(dto.startDate, dto.endDate, user, (req as any).correlationId);
  }

  @Post('periods/reopen')
  @ApiOperation({ summary: 'Reopen a closed attendance period (special permission)' })
  @Permissions('attendance:manage')
  async reopenPeriod(
    @Body() dto: ReopenPeriodDto,
    @CurrentUser() user: CurrentUserPayload,
    @Req() req: Request,
  ) {
    return this.attendanceService.reopenPeriod(dto.periodId, dto.reason, user, (req as any).correlationId);
  }
}
