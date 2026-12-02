import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiParam, ApiQuery } from '@nestjs/swagger';
import { Request } from 'express';
import { LeaveService } from './leave.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../rbac/guards/permissions.guard';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { CurrentUser, CurrentUserPayload } from '../../common/decorators/current-user.decorator';
import { CreateLeaveRequestDto, ApproveLeaveRequestDto, RejectLeaveRequestDto, CancelLeaveRequestDto } from './dto/create-leave-request.dto';
import { CreateLeaveTypeDto, UpdateLeaveTypeDto } from './dto/create-leave-type.dto';
import { AdjustBalanceDto } from './dto/adjust-balance.dto';

@ApiTags('Leave')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('leave')
export class LeaveController {
  constructor(private readonly leaveService: LeaveService) {}

  // ========== LEAVE TYPES ==========

  @Get('types')
  @ApiOperation({ summary: 'Get all leave types' })
  @Permissions('leave:read')
  async getLeaveTypes(@Query('activeOnly') activeOnly: boolean = true) {
    return this.leaveService.getLeaveTypes(activeOnly);
  }

  @Post('types')
  @ApiOperation({ summary: 'Create a new leave type' })
  @Permissions('leave:manage')
  async createLeaveType(
    @Body() dto: CreateLeaveTypeDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.leaveService.createLeaveType(dto, user.userId);
  }

  @Patch('types/:id')
  @ApiOperation({ summary: 'Update leave type' })
  @Permissions('leave:manage')
  async updateLeaveType(@Param('id') id: string, @Body() dto: UpdateLeaveTypeDto) {
    return this.leaveService.updateLeaveType(id, dto);
  }

  // ========== LEAVE BALANCE ==========

  @Get('balance/:employeeId')
  @ApiOperation({ summary: 'Get leave balance for an employee' })
  @ApiParam({ name: 'employeeId' })
  @Permissions('leave:read')
  async getBalance(
    @Param('employeeId') employeeId: string,
    @Query('year') year?: number,
  ) {
    return this.leaveService.getBalance(employeeId, year);
  }

  @Get('my-balance')
  @ApiOperation({ summary: 'Get my leave balance' })
  @Permissions('leave:read')
  async getMyBalance(
    @CurrentUser() user: CurrentUserPayload,
    @Query('year') year?: number,
  ) {
    if (!user.employeeId) return [];
    return this.leaveService.getBalance(user.employeeId, year);
  }

  @Post('balance/adjust')
  @ApiOperation({ summary: 'Manually adjust leave balance' })
  @Permissions('leave:manage')
  async adjustBalance(
    @Body() dto: AdjustBalanceDto,
    @CurrentUser() user: CurrentUserPayload,
    @Req() req: Request,
  ) {
    return this.leaveService.adjustBalance(dto, user, (req as any).correlationId);
  }

  // ========== LEAVE REQUESTS ==========

  @Post('requests')
  @ApiOperation({ summary: 'Create a leave request (saved as draft)' })
  @Permissions('leave:create')
  async createRequest(
    @Body() dto: CreateLeaveRequestDto,
    @CurrentUser() user: CurrentUserPayload,
    @Req() req: Request,
  ) {
    return this.leaveService.createRequest(dto, user, (req as any).correlationId);
  }

  @Get('requests')
  @ApiOperation({ summary: 'List leave requests' })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'employeeId', required: false })
  @Permissions('leave:read')
  async findRequests(
    @CurrentUser() user: CurrentUserPayload,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('status') status?: string,
    @Query('employeeId') employeeId?: string,
  ) {
    return this.leaveService.findRequests(user, { page, limit, status, employeeId });
  }

  @Get('requests/pending')
  @ApiOperation({ summary: 'Get pending approval requests assigned to me' })
  @Permissions('leave:approve')
  async getPendingApprovals(
    @CurrentUser() user: CurrentUserPayload,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.leaveService.getPendingApprovals(user, page, limit);
  }

  @Get('requests/:id')
  @ApiOperation({ summary: 'Get leave request by ID' })
  @Permissions('leave:read')
  async findRequestById(
    @Param('id') id: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.leaveService.findRequestById(id, user);
  }

  @Post('requests/:id/submit')
  @ApiOperation({ summary: 'Submit leave request for approval' })
  @Permissions('leave:create')
  async submitRequest(
    @Param('id') id: string,
    @CurrentUser() user: CurrentUserPayload,
    @Req() req: Request,
  ) {
    return this.leaveService.submitRequest(id, user, (req as any).correlationId);
  }

  @Post('requests/:id/approve')
  @ApiOperation({ summary: 'Approve a leave request' })
  @Permissions('leave:approve')
  async approveRequest(
    @Param('id') id: string,
    @Body() dto: ApproveLeaveRequestDto,
    @CurrentUser() user: CurrentUserPayload,
    @Req() req: Request,
  ) {
    return this.leaveService.approveRequest(id, dto, user, (req as any).correlationId);
  }

  @Post('requests/:id/reject')
  @ApiOperation({ summary: 'Reject a leave request' })
  @Permissions('leave:approve')
  async rejectRequest(
    @Param('id') id: string,
    @Body() dto: RejectLeaveRequestDto,
    @CurrentUser() user: CurrentUserPayload,
    @Req() req: Request,
  ) {
    return this.leaveService.rejectRequest(id, dto, user, (req as any).correlationId);
  }

  @Post('requests/:id/cancel')
  @ApiOperation({ summary: 'Cancel a leave request' })
  @Permissions('leave:create')
  async cancelRequest(
    @Param('id') id: string,
    @Body() dto: CancelLeaveRequestDto,
    @CurrentUser() user: CurrentUserPayload,
    @Req() req: Request,
  ) {
    return this.leaveService.cancelRequest(id, dto, user, (req as any).correlationId);
  }
}
