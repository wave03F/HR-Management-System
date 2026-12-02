import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { RbacService } from '../rbac/rbac.service';
import { AuditService } from '../audit/audit.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CurrentUserPayload } from '../../common/decorators/current-user.decorator';
import { AuditAction, LeaveRequestStatus, NotificationType } from '../../common/enums';
import { CreateLeaveRequestDto, ApproveLeaveRequestDto, RejectLeaveRequestDto, CancelLeaveRequestDto } from './dto/create-leave-request.dto';
import { CreateLeaveTypeDto, UpdateLeaveTypeDto } from './dto/create-leave-type.dto';
import { AdjustBalanceDto } from './dto/adjust-balance.dto';
import { PaginatedResponseDto } from '../../common/dto/pagination.dto';

// Valid state transitions for Leave Requests (Req 6.3)
const LEAVE_STATUS_TRANSITIONS: Record<string, string[]> = {
  DRAFT: ['PENDING_APPROVAL', 'CANCELLED'],
  PENDING_APPROVAL: ['APPROVED', 'REJECTED', 'CANCELLED'],
  APPROVED: [],   // Terminal
  REJECTED: [],   // Terminal
  CANCELLED: [],  // Terminal
};

@Injectable()
export class LeaveService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly rbacService: RbacService,
    private readonly auditService: AuditService,
    private readonly notificationsService: NotificationsService,
  ) {}

  // ========================================
  // LEAVE TYPE MANAGEMENT (Req 5.1)
  // ========================================

  async createLeaveType(dto: CreateLeaveTypeDto, userId: string) {
    const existing = await this.prisma.leaveType.findUnique({ where: { code: dto.code } });
    if (existing) throw new BadRequestException(`Leave type code ${dto.code} already exists`);

    return this.prisma.leaveType.create({
      data: {
        code: dto.code,
        name: dto.name,
        description: dto.description,
        unit: dto.unit || 'DAY',
        maxDaysPerYear: dto.maxDaysPerYear,
        allowNegative: dto.allowNegative ?? false,
        requiresDocument: dto.requiresDocument ?? false,
        minDaysForDoc: dto.minDaysForDoc,
        allowHalfDay: dto.allowHalfDay ?? true,
        effectiveFrom: dto.effectiveFrom ? new Date(dto.effectiveFrom) : new Date(),
        effectiveTo: dto.effectiveTo ? new Date(dto.effectiveTo) : undefined,
      },
    });
  }

  async updateLeaveType(id: string, dto: UpdateLeaveTypeDto) {
    const existing = await this.prisma.leaveType.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Leave type not found');

    // Bump policy version on changes (Req 5.5)
    return this.prisma.leaveType.update({
      where: { id },
      data: {
        ...dto,
        policyVersion: existing.policyVersion + 1,
      },
    });
  }

  async getLeaveTypes(activeOnly: boolean = true) {
    return this.prisma.leaveType.findMany({
      where: activeOnly ? { isActive: true } : undefined,
      orderBy: { name: 'asc' },
    });
  }

  // ========================================
  // LEAVE BALANCE (Req 5.2-5.7)
  // ========================================

  async getBalance(employeeId: string, year?: number) {
    const targetYear = year || new Date().getFullYear();
    const balances = await this.prisma.leaveBalance.findMany({
      where: { employeeId, year: targetYear },
      include: { leaveType: true },
    });

    return balances.map((b) => ({
      ...b,
      available: Number(b.entitlement) + Number(b.carried) + Number(b.adjustment) - Number(b.used) - Number(b.pending),
    }));
  }

  async adjustBalance(dto: AdjustBalanceDto, user: CurrentUserPayload, correlationId?: string) {
    const year = new Date().getFullYear();

    // Ensure balance record exists
    let balance = await this.prisma.leaveBalance.findUnique({
      where: { employeeId_leaveTypeId_year: { employeeId: dto.employeeId, leaveTypeId: dto.leaveTypeId, year } },
    });

    if (!balance) {
      balance = await this.prisma.leaveBalance.create({
        data: { employeeId: dto.employeeId, leaveTypeId: dto.leaveTypeId, year, entitlement: 0 },
      });
    }

    // Update balance and create transaction (Req 5.3, 5.6)
    const result = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.leaveBalance.update({
        where: { id: balance!.id },
        data: { adjustment: { increment: dto.amount } },
      });

      await tx.leaveBalanceTransaction.create({
        data: {
          employeeId: dto.employeeId,
          leaveTypeId: dto.leaveTypeId,
          type: 'ADJUSTMENT',
          amount: dto.amount,
          description: dto.description,
          reference: dto.reference,
          createdBy: user.userId,
        },
      });

      return updated;
    });

    await this.auditService.log({
      action: AuditAction.UPDATE,
      actor: user.userId,
      resourceType: 'LeaveBalance',
      resourceId: balance.id,
      result: 'SUCCESS',
      correlationId,
      details: { amount: dto.amount, description: dto.description, reference: dto.reference },
    });

    return result;
  }

  // ========================================
  // LEAVE REQUEST (Req 6.1-6.10)
  // ========================================

  async createRequest(dto: CreateLeaveRequestDto, user: CurrentUserPayload, correlationId?: string) {
    if (!user.employeeId) throw new ForbiddenException('No employee profile linked');

    // Validate leave type
    const leaveType = await this.prisma.leaveType.findUnique({ where: { id: dto.leaveTypeId } });
    if (!leaveType || !leaveType.isActive) throw new BadRequestException('Invalid or inactive leave type');

    // Half day validation
    if (dto.isHalfDay && !leaveType.allowHalfDay) {
      throw new BadRequestException('Half day is not allowed for this leave type');
    }
    if (dto.isHalfDay && !dto.halfDayPeriod) {
      throw new BadRequestException('Half day period (MORNING/AFTERNOON) is required');
    }

    // Calculate total days (Req 5.2)
    const startDate = new Date(dto.startDate);
    const endDate = new Date(dto.endDate);
    if (endDate < startDate) throw new BadRequestException('End date must be after start date');

    const totalDays = dto.isHalfDay ? 0.5 : this.calculateWorkDays(startDate, endDate);

    // Create as DRAFT (Req 6.1)
    const request = await this.prisma.leaveRequest.create({
      data: {
        employeeId: user.employeeId,
        leaveTypeId: dto.leaveTypeId,
        startDate,
        endDate,
        totalDays,
        isHalfDay: dto.isHalfDay ?? false,
        halfDayPeriod: dto.halfDayPeriod,
        reason: dto.reason,
        status: LeaveRequestStatus.DRAFT,
      },
      include: { leaveType: true },
    });

    await this.auditService.log({
      action: AuditAction.CREATE,
      actor: user.userId,
      resourceType: 'LeaveRequest',
      resourceId: request.id,
      result: 'SUCCESS',
      correlationId,
    });

    return request;
  }

  async submitRequest(id: string, user: CurrentUserPayload, correlationId?: string) {
    const request = await this.prisma.leaveRequest.findUnique({
      where: { id },
      include: { leaveType: true, employee: { select: { managerId: true, firstName: true, lastName: true } } },
    });

    if (!request) throw new NotFoundException('Leave request not found');
    if (request.employeeId !== user.employeeId) throw new ForbiddenException('Access denied');
    if (request.status !== LeaveRequestStatus.DRAFT) {
      throw new BadRequestException('Can only submit requests in DRAFT status');
    }

    // Check overlap (Req 6.3)
    await this.checkOverlap(request.employeeId, request.startDate, request.endDate, id);

    // Check balance sufficiency (Req 5.4)
    await this.checkBalanceSufficiency(request.employeeId, request.leaveTypeId, Number(request.totalDays));

    // Check document requirement (Req 6.2)
    if (request.leaveType.requiresDocument && request.leaveType.minDaysForDoc) {
      if (Number(request.totalDays) >= request.leaveType.minDaysForDoc) {
        const docs = await this.prisma.fileRecord.count({
          where: { resourceType: 'LEAVE_REQUEST', resourceId: id },
        });
        if (docs === 0) {
          throw new BadRequestException(
            `Document required for ${request.leaveType.name} of ${request.leaveType.minDaysForDoc}+ days`,
          );
        }
      }
    }

    // Determine approver (Req 6.4)
    const approverId = await this.determineApprover(request.employeeId);

    // Transition to PENDING_APPROVAL and reserve balance
    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.leaveRequest.update({
        where: { id },
        data: {
          status: LeaveRequestStatus.PENDING_APPROVAL,
          currentApprover: approverId,
          version: { increment: 1 },
        },
      });

      // Reserve balance (pending)
      const year = request.startDate.getFullYear();
      await tx.leaveBalance.upsert({
        where: { employeeId_leaveTypeId_year: { employeeId: request.employeeId, leaveTypeId: request.leaveTypeId, year } },
        update: { pending: { increment: Number(request.totalDays) } },
        create: { employeeId: request.employeeId, leaveTypeId: request.leaveTypeId, year, pending: Number(request.totalDays) },
      });

      return result;
    });

    // Notify approver (Req 15.1)
    if (approverId) {
      const approverUser = await this.prisma.user.findFirst({ where: { employeeId: approverId } });
      if (approverUser) {
        await this.notificationsService.create({
          userId: approverUser.id,
          type: NotificationType.APPROVAL_REQUIRED,
          title: 'Leave Request Pending Approval',
          message: `${request.employee.firstName} ${request.employee.lastName} submitted a leave request (${request.leaveType.name})`,
          resourceType: 'LEAVE_REQUEST',
          resourceId: id,
        });
      }
    }

    await this.auditService.log({
      action: AuditAction.STATUS_CHANGE,
      actor: user.userId,
      resourceType: 'LeaveRequest',
      resourceId: id,
      result: 'SUCCESS',
      correlationId,
      previousValues: { status: LeaveRequestStatus.DRAFT },
      newValues: { status: LeaveRequestStatus.PENDING_APPROVAL },
    });

    return updated;
  }

  async approveRequest(id: string, dto: ApproveLeaveRequestDto, user: CurrentUserPayload, correlationId?: string) {
    const request = await this.prisma.leaveRequest.findUnique({
      where: { id },
      include: { employee: true },
    });

    if (!request) throw new NotFoundException('Leave request not found');
    if (request.status !== LeaveRequestStatus.PENDING_APPROVAL) {
      throw new BadRequestException('Request is not pending approval');
    }

    // Self-approval check (Req 6.7)
    if (request.employeeId === user.employeeId) {
      throw new ForbiddenException('Cannot approve your own leave request');
    }

    // Verify approver authority
    if (request.currentApprover && user.employeeId !== request.currentApprover) {
      // Check if user has HR role with leave:approve permission
      const hasHrApprove = await this.rbacService.hasPermission(user.userId, 'leave:approve');
      const canAccessEmployee = await this.rbacService.canAccessEmployee(user, request.employeeId);
      if (!hasHrApprove || !canAccessEmployee) {
        throw new ForbiddenException('Not authorized to approve this request');
      }
    }

    // Approve: move pending to used (Req 6.5)
    const result = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.leaveRequest.update({
        where: { id },
        data: {
          status: LeaveRequestStatus.APPROVED,
          currentApprover: null,
          version: { increment: 1 },
        },
      });

      await tx.leaveApproval.create({
        data: {
          leaveRequestId: id,
          approverId: user.userId,
          action: 'APPROVED',
          comment: dto.comment,
        },
      });

      // Move from pending to used
      const year = request.startDate.getFullYear();
      await tx.leaveBalance.update({
        where: { employeeId_leaveTypeId_year: { employeeId: request.employeeId, leaveTypeId: request.leaveTypeId, year } },
        data: {
          pending: { decrement: Number(request.totalDays) },
          used: { increment: Number(request.totalDays) },
        },
      });

      // Create balance transaction
      await tx.leaveBalanceTransaction.create({
        data: {
          employeeId: request.employeeId,
          leaveTypeId: request.leaveTypeId,
          leaveRequestId: id,
          type: 'USED',
          amount: -Number(request.totalDays),
          description: `Leave approved: ${request.startDate.toISOString().split('T')[0]} to ${request.endDate.toISOString().split('T')[0]}`,
          createdBy: user.userId,
        },
      });

      return updated;
    });

    // Notify requester (Req 15.2)
    const requesterUser = await this.prisma.user.findFirst({ where: { employeeId: request.employeeId } });
    if (requesterUser) {
      await this.notificationsService.create({
        userId: requesterUser.id,
        type: NotificationType.REQUEST_APPROVED,
        title: 'Leave Request Approved',
        message: `Your leave request has been approved`,
        resourceType: 'LEAVE_REQUEST',
        resourceId: id,
      });
    }

    await this.auditService.log({
      action: AuditAction.APPROVE,
      actor: user.userId,
      resourceType: 'LeaveRequest',
      resourceId: id,
      result: 'SUCCESS',
      correlationId,
      previousValues: { status: LeaveRequestStatus.PENDING_APPROVAL },
      newValues: { status: LeaveRequestStatus.APPROVED },
    });

    return result;
  }

  async rejectRequest(id: string, dto: RejectLeaveRequestDto, user: CurrentUserPayload, correlationId?: string) {
    const request = await this.prisma.leaveRequest.findUnique({
      where: { id },
      include: { employee: true },
    });

    if (!request) throw new NotFoundException('Leave request not found');
    if (request.status !== LeaveRequestStatus.PENDING_APPROVAL) {
      throw new BadRequestException('Request is not pending approval');
    }

    // Reject: return pending to available (Req 6.6)
    const result = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.leaveRequest.update({
        where: { id },
        data: {
          status: LeaveRequestStatus.REJECTED,
          currentApprover: null,
          version: { increment: 1 },
        },
      });

      await tx.leaveApproval.create({
        data: {
          leaveRequestId: id,
          approverId: user.userId,
          action: 'REJECTED',
          comment: dto.comment,
        },
      });

      // Return pending balance
      const year = request.startDate.getFullYear();
      await tx.leaveBalance.update({
        where: { employeeId_leaveTypeId_year: { employeeId: request.employeeId, leaveTypeId: request.leaveTypeId, year } },
        data: { pending: { decrement: Number(request.totalDays) } },
      });

      return updated;
    });

    // Notify requester (Req 15.2)
    const requesterUser = await this.prisma.user.findFirst({ where: { employeeId: request.employeeId } });
    if (requesterUser) {
      await this.notificationsService.create({
        userId: requesterUser.id,
        type: NotificationType.REQUEST_REJECTED,
        title: 'Leave Request Rejected',
        message: `Your leave request has been rejected. Reason: ${dto.comment}`,
        resourceType: 'LEAVE_REQUEST',
        resourceId: id,
      });
    }

    await this.auditService.log({
      action: AuditAction.REJECT,
      actor: user.userId,
      resourceType: 'LeaveRequest',
      resourceId: id,
      result: 'SUCCESS',
      correlationId,
      previousValues: { status: LeaveRequestStatus.PENDING_APPROVAL },
      newValues: { status: LeaveRequestStatus.REJECTED },
      details: { comment: dto.comment },
    });

    return result;
  }

  async cancelRequest(id: string, dto: CancelLeaveRequestDto, user: CurrentUserPayload, correlationId?: string) {
    const request = await this.prisma.leaveRequest.findUnique({ where: { id } });
    if (!request) throw new NotFoundException('Leave request not found');

    // Only owner can cancel (or HR)
    if (request.employeeId !== user.employeeId) {
      const hasPermission = await this.rbacService.hasPermission(user.userId, 'leave:manage');
      if (!hasPermission) throw new ForbiddenException('Access denied');
    }

    // Check valid transition (Req 6.9)
    const allowed = LEAVE_STATUS_TRANSITIONS[request.status] || [];
    if (!allowed.includes(LeaveRequestStatus.CANCELLED)) {
      throw new BadRequestException(`Cannot cancel request in ${request.status} status`);
    }

    // Cancel and return balance (Req 6.8)
    const result = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.leaveRequest.update({
        where: { id },
        data: {
          status: LeaveRequestStatus.CANCELLED,
          cancelReason: dto.reason,
          currentApprover: null,
          version: { increment: 1 },
        },
      });

      // Return balance based on previous status
      const year = request.startDate.getFullYear();
      if (request.status === LeaveRequestStatus.PENDING_APPROVAL) {
        await tx.leaveBalance.update({
          where: { employeeId_leaveTypeId_year: { employeeId: request.employeeId, leaveTypeId: request.leaveTypeId, year } },
          data: { pending: { decrement: Number(request.totalDays) } },
        });
      } else if (request.status === LeaveRequestStatus.APPROVED) {
        await tx.leaveBalance.update({
          where: { employeeId_leaveTypeId_year: { employeeId: request.employeeId, leaveTypeId: request.leaveTypeId, year } },
          data: { used: { decrement: Number(request.totalDays) } },
        });

        await tx.leaveBalanceTransaction.create({
          data: {
            employeeId: request.employeeId,
            leaveTypeId: request.leaveTypeId,
            leaveRequestId: id,
            type: 'RETURNED',
            amount: Number(request.totalDays),
            description: 'Leave cancelled - balance returned',
            createdBy: user.userId,
          },
        });
      }

      return updated;
    });

    await this.auditService.log({
      action: AuditAction.STATUS_CHANGE,
      actor: user.userId,
      resourceType: 'LeaveRequest',
      resourceId: id,
      result: 'SUCCESS',
      correlationId,
      previousValues: { status: request.status },
      newValues: { status: LeaveRequestStatus.CANCELLED },
    });

    return result;
  }

  // ========================================
  // QUERIES
  // ========================================

  async findRequests(
    user: CurrentUserPayload,
    params: { page?: number; limit?: number; status?: string; employeeId?: string },
  ) {
    const page = params.page || 1;
    const limit = params.limit || 20;

    const where: any = {};

    // DataScope filtering
    const scope = this.rbacService.getEffectiveDataScope(user);
    if (scope === 'SELF') {
      where.employeeId = user.employeeId;
    } else if (scope === 'TEAM' && user.employeeId) {
      const subordinateIds = await this.rbacService.getSubordinateIds(user.employeeId);
      where.employeeId = { in: [user.employeeId, ...subordinateIds] };
    } else if (scope === 'DEPARTMENT') {
      const filter = await this.rbacService.buildEmployeeFilter(user);
      if (filter.departmentId) {
        where.employee = { departmentId: filter.departmentId };
      }
    }
    // ORGANIZATION scope = no filter

    if (params.status) where.status = params.status;
    if (params.employeeId) where.employeeId = params.employeeId;

    const [data, total] = await Promise.all([
      this.prisma.leaveRequest.findMany({
        where,
        include: {
          leaveType: { select: { code: true, name: true } },
          employee: { select: { id: true, employeeCode: true, firstName: true, lastName: true } },
          approvals: { orderBy: { actionAt: 'desc' } },
        },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.leaveRequest.count({ where }),
    ]);

    return new PaginatedResponseDto(data, total, page, limit);
  }

  async findRequestById(id: string, user: CurrentUserPayload) {
    const request = await this.prisma.leaveRequest.findUnique({
      where: { id },
      include: {
        leaveType: true,
        employee: { select: { id: true, employeeCode: true, firstName: true, lastName: true, departmentId: true } },
        approvals: { orderBy: { actionAt: 'desc' } },
        documents: { where: { status: 'SAFE' } },
      },
    });

    if (!request) throw new NotFoundException('Leave request not found');

    // Check DataScope
    const canAccess = await this.rbacService.canAccessEmployee(user, request.employeeId);
    if (!canAccess && request.employeeId !== user.employeeId) {
      throw new NotFoundException('Leave request not found');
    }

    return request;
  }

  async getPendingApprovals(user: CurrentUserPayload, page: number = 1, limit: number = 20) {
    if (!user.employeeId) return new PaginatedResponseDto([], 0, page, limit);

    const [data, total] = await Promise.all([
      this.prisma.leaveRequest.findMany({
        where: {
          status: LeaveRequestStatus.PENDING_APPROVAL,
          currentApprover: user.employeeId,
        },
        include: {
          leaveType: { select: { code: true, name: true } },
          employee: { select: { id: true, employeeCode: true, firstName: true, lastName: true } },
        },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.leaveRequest.count({
        where: { status: LeaveRequestStatus.PENDING_APPROVAL, currentApprover: user.employeeId },
      }),
    ]);

    return new PaginatedResponseDto(data, total, page, limit);
  }

  // ========================================
  // HELPERS
  // ========================================

  private async checkOverlap(employeeId: string, startDate: Date, endDate: Date, excludeId?: string) {
    const where: any = {
      employeeId,
      status: { in: [LeaveRequestStatus.PENDING_APPROVAL, LeaveRequestStatus.APPROVED] },
      OR: [
        { startDate: { lte: endDate }, endDate: { gte: startDate } },
      ],
    };
    if (excludeId) where.id = { not: excludeId };

    const overlapping = await this.prisma.leaveRequest.findFirst({ where });
    if (overlapping) {
      throw new BadRequestException(
        `Leave request overlaps with existing request (${overlapping.startDate.toISOString().split('T')[0]} - ${overlapping.endDate.toISOString().split('T')[0]})`,
      );
    }
  }

  private async checkBalanceSufficiency(employeeId: string, leaveTypeId: string, totalDays: number) {
    const leaveType = await this.prisma.leaveType.findUnique({ where: { id: leaveTypeId } });
    if (!leaveType) return;

    // If negative balance is allowed, skip check
    if (leaveType.allowNegative) return;

    const year = new Date().getFullYear();
    const balance = await this.prisma.leaveBalance.findUnique({
      where: { employeeId_leaveTypeId_year: { employeeId, leaveTypeId, year } },
    });

    if (!balance) {
      if (totalDays > 0) {
        throw new BadRequestException('Insufficient leave balance. No balance record found.');
      }
      return;
    }

    const available = Number(balance.entitlement) + Number(balance.carried) + Number(balance.adjustment) - Number(balance.used) - Number(balance.pending);
    if (totalDays > available) {
      throw new BadRequestException(
        `Insufficient leave balance. Available: ${available} days, Requested: ${totalDays} days`,
      );
    }
  }

  private async determineApprover(employeeId: string): Promise<string | null> {
    // Simple: direct manager (based on ApprovalRoute config)
    const employee = await this.prisma.employee.findUnique({
      where: { id: employeeId },
      select: { managerId: true },
    });
    return employee?.managerId || null;
  }

  private calculateWorkDays(startDate: Date, endDate: Date): number {
    let count = 0;
    const current = new Date(startDate);
    while (current <= endDate) {
      const day = current.getDay();
      if (day !== 0 && day !== 6) { // Exclude weekends
        count++;
      }
      current.setDate(current.getDate() + 1);
    }
    return count;
  }
}
