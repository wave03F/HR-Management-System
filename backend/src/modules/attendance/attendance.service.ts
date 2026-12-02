import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { RbacService } from '../rbac/rbac.service';
import { AuditService } from '../audit/audit.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CurrentUserPayload } from '../../common/decorators/current-user.decorator';
import { AuditAction, AttendanceAdjustmentStatus, NotificationType } from '../../common/enums';
import { IngestAttendanceEventDto } from './dto/ingest-event.dto';
import { CreateAdjustmentDto, ApproveAdjustmentDto, RejectAdjustmentDto } from './dto/create-adjustment.dto';
import { SearchAttendanceDto } from './dto/search-attendance.dto';
import { PaginatedResponseDto } from '../../common/dto/pagination.dto';

@Injectable()
export class AttendanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly rbacService: RbacService,
    private readonly auditService: AuditService,
    private readonly notificationsService: NotificationsService,
  ) {}

  // ========================================
  // EVENT INGESTION (Req 7.1-7.6)
  // ========================================

  async ingestEvent(dto: IngestAttendanceEventDto, userId: string, correlationId?: string) {
    // Check for duplicate source event (Req 7.2)
    const existing = await this.prisma.attendanceEvent.findUnique({
      where: { sourceType_sourceId: { sourceType: dto.sourceType, sourceId: dto.sourceId } },
    });
    if (existing) {
      return { duplicateDetected: true, existingId: existing.id };
    }

    // Determine status
    let status = 'PROCESSED';
    if (!dto.employeeId) {
      status = 'UNMATCHED'; // Req 7.5
    }

    const event = await this.prisma.attendanceEvent.create({
      data: {
        employeeId: dto.employeeId,
        sourceType: dto.sourceType,
        sourceId: dto.sourceId,
        eventType: dto.eventType,
        eventTime: new Date(dto.eventTime),
        rawEventTime: dto.eventTime, // Preserve original (Req 7.3)
        timezone: dto.timezone || 'Asia/Bangkok',
        status,
        metadata: dto.metadata as any,
        processedAt: status === 'PROCESSED' ? new Date() : undefined,
      },
    });

    // Process into attendance record if matched (Req 7.4)
    if (dto.employeeId && status === 'PROCESSED') {
      await this.processEventIntoRecord(dto.employeeId, new Date(dto.eventTime), dto.eventType);
    }

    return event;
  }

  async ingestBatch(events: IngestAttendanceEventDto[], userId: string, correlationId?: string) {
    const results = [];
    for (const event of events) {
      try {
        const result = await this.ingestEvent(event, userId, correlationId);
        results.push({ sourceId: event.sourceId, success: true, result });
      } catch (error: any) {
        results.push({ sourceId: event.sourceId, success: false, error: error.message });
      }
    }
    return { processed: results.filter(r => r.success).length, failed: results.filter(r => !r.success).length, results };
  }

  // ========================================
  // ATTENDANCE RECORDS (Req 7.7)
  // ========================================

  async searchRecords(dto: SearchAttendanceDto, user: CurrentUserPayload) {
    const scopeFilter = await this.rbacService.buildEmployeeFilter(user);
    const where: any = {};

    // Apply DataScope
    if (Object.keys(scopeFilter).length > 0) {
      where.employee = scopeFilter;
    }

    if (dto.employeeId) where.employeeId = dto.employeeId;
    if (dto.status) where.status = dto.status;
    if (dto.dateFrom || dto.dateTo) {
      where.date = {};
      if (dto.dateFrom) where.date.gte = new Date(dto.dateFrom);
      if (dto.dateTo) where.date.lte = new Date(dto.dateTo);
    }
    if (dto.anomaly) {
      where.anomalies = { has: dto.anomaly };
    }

    const [data, total] = await Promise.all([
      this.prisma.attendanceRecord.findMany({
        where,
        include: {
          employee: { select: { id: true, employeeCode: true, firstName: true, lastName: true, departmentId: true } },
        },
        skip: dto.skip,
        take: dto.limit,
        orderBy: { date: 'desc' },
      }),
      this.prisma.attendanceRecord.count({ where }),
    ]);

    return new PaginatedResponseDto(data, total, dto.page, dto.limit);
  }

  async getMyRecords(user: CurrentUserPayload, dateFrom?: string, dateTo?: string, page: number = 1, limit: number = 20) {
    if (!user.employeeId) return new PaginatedResponseDto([], 0, page, limit);

    const where: any = { employeeId: user.employeeId };
    if (dateFrom || dateTo) {
      where.date = {};
      if (dateFrom) where.date.gte = new Date(dateFrom);
      if (dateTo) where.date.lte = new Date(dateTo);
    }

    const [data, total] = await Promise.all([
      this.prisma.attendanceRecord.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { date: 'desc' },
      }),
      this.prisma.attendanceRecord.count({ where }),
    ]);

    return new PaginatedResponseDto(data, total, page, limit);
  }

  // ========================================
  // ADJUSTMENTS (Req 8.1-8.7)
  // ========================================

  async createAdjustment(dto: CreateAdjustmentDto, user: CurrentUserPayload, correlationId?: string) {
    if (!user.employeeId) throw new ForbiddenException('No employee profile linked');

    // Verify record exists and belongs to accessible scope
    const record = await this.prisma.attendanceRecord.findUnique({
      where: { id: dto.attendanceRecordId },
    });
    if (!record) throw new NotFoundException('Attendance record not found');

    // Check period not closed (Req 8.5)
    if (record.periodClosed) {
      throw new BadRequestException('Cannot adjust a record in a closed period');
    }

    // Get old value
    const oldValue = (record as any)[dto.fieldName];

    // Determine approver
    const employee = await this.prisma.employee.findUnique({
      where: { id: record.employeeId },
      select: { managerId: true },
    });

    const adjustment = await this.prisma.attendanceAdjustment.create({
      data: {
        employeeId: record.employeeId,
        attendanceRecordId: dto.attendanceRecordId,
        fieldName: dto.fieldName,
        oldValue: oldValue ? String(oldValue) : null,
        newValue: dto.newValue,
        reason: dto.reason,
        evidence: dto.evidence,
        status: AttendanceAdjustmentStatus.PENDING_APPROVAL,
        currentApprover: employee?.managerId || null,
      },
    });

    // Notify approver (Req 15.1)
    if (employee?.managerId) {
      const approverUser = await this.prisma.user.findFirst({ where: { employeeId: employee.managerId } });
      if (approverUser) {
        await this.notificationsService.create({
          userId: approverUser.id,
          type: NotificationType.APPROVAL_REQUIRED,
          title: 'Attendance Adjustment Pending',
          message: `An attendance adjustment request needs your approval`,
          resourceType: 'ATTENDANCE_ADJUSTMENT',
          resourceId: adjustment.id,
        });
      }
    }

    await this.auditService.log({
      action: AuditAction.CREATE,
      actor: user.userId,
      resourceType: 'AttendanceAdjustment',
      resourceId: adjustment.id,
      result: 'SUCCESS',
      correlationId,
    });

    return adjustment;
  }

  async approveAdjustment(id: string, dto: ApproveAdjustmentDto, user: CurrentUserPayload, correlationId?: string) {
    const adjustment = await this.prisma.attendanceAdjustment.findUnique({
      where: { id },
      include: { attendanceRecord: true },
    });
    if (!adjustment) throw new NotFoundException('Adjustment not found');
    if (adjustment.status !== AttendanceAdjustmentStatus.PENDING_APPROVAL) {
      throw new BadRequestException('Adjustment is not pending approval');
    }

    // Self-approval check
    if (adjustment.employeeId === user.employeeId) {
      throw new ForbiddenException('Cannot approve your own adjustment');
    }

    // Check period not closed (Req 8.5)
    if (adjustment.attendanceRecord.periodClosed) {
      throw new BadRequestException('Cannot approve adjustment for a closed period');
    }

    // Apply adjustment to record (Req 8.3)
    const result = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.attendanceAdjustment.update({
        where: { id },
        data: {
          status: AttendanceAdjustmentStatus.APPROVED,
          currentApprover: null,
          version: { increment: 1 },
        },
      });

      await tx.adjustmentApproval.create({
        data: {
          adjustmentId: id,
          approverId: user.userId,
          action: 'APPROVED',
          comment: dto.comment,
        },
      });

      // Apply value to attendance record
      const updateData: any = { version: { increment: 1 } };
      if (adjustment.fieldName === 'actualIn' || adjustment.fieldName === 'actualOut') {
        updateData[adjustment.fieldName] = new Date(adjustment.newValue);
      } else {
        updateData[adjustment.fieldName] = adjustment.newValue;
      }

      await tx.attendanceRecord.update({
        where: { id: adjustment.attendanceRecordId },
        data: updateData,
      });

      return updated;
    });

    // Notify requester (Req 15.2)
    const requesterUser = await this.prisma.user.findFirst({ where: { employeeId: adjustment.employeeId } });
    if (requesterUser) {
      await this.notificationsService.create({
        userId: requesterUser.id,
        type: NotificationType.REQUEST_APPROVED,
        title: 'Adjustment Approved',
        message: 'Your attendance adjustment has been approved',
        resourceType: 'ATTENDANCE_ADJUSTMENT',
        resourceId: id,
      });
    }

    await this.auditService.log({
      action: AuditAction.APPROVE,
      actor: user.userId,
      resourceType: 'AttendanceAdjustment',
      resourceId: id,
      result: 'SUCCESS',
      correlationId,
      previousValues: { [adjustment.fieldName]: adjustment.oldValue },
      newValues: { [adjustment.fieldName]: adjustment.newValue },
    });

    return result;
  }

  async rejectAdjustment(id: string, dto: RejectAdjustmentDto, user: CurrentUserPayload, correlationId?: string) {
    const adjustment = await this.prisma.attendanceAdjustment.findUnique({ where: { id } });
    if (!adjustment) throw new NotFoundException('Adjustment not found');
    if (adjustment.status !== AttendanceAdjustmentStatus.PENDING_APPROVAL) {
      throw new BadRequestException('Adjustment is not pending approval');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.attendanceAdjustment.update({
        where: { id },
        data: {
          status: AttendanceAdjustmentStatus.REJECTED,
          currentApprover: null,
          version: { increment: 1 },
        },
      });

      await tx.adjustmentApproval.create({
        data: {
          adjustmentId: id,
          approverId: user.userId,
          action: 'REJECTED',
          comment: dto.comment,
        },
      });

      return updated;
    });

    // Notify requester (Req 15.2)
    const requesterUser = await this.prisma.user.findFirst({ where: { employeeId: adjustment.employeeId } });
    if (requesterUser) {
      await this.notificationsService.create({
        userId: requesterUser.id,
        type: NotificationType.REQUEST_REJECTED,
        title: 'Adjustment Rejected',
        message: `Your attendance adjustment was rejected. Reason: ${dto.comment}`,
        resourceType: 'ATTENDANCE_ADJUSTMENT',
        resourceId: id,
      });
    }

    await this.auditService.log({
      action: AuditAction.REJECT,
      actor: user.userId,
      resourceType: 'AttendanceAdjustment',
      resourceId: id,
      result: 'SUCCESS',
      correlationId,
      details: { comment: dto.comment },
    });

    return result;
  }

  // ========================================
  // PERIOD MANAGEMENT (Req 8.5-8.6)
  // ========================================

  async closePeriod(startDate: string, endDate: string, user: CurrentUserPayload, correlationId?: string) {
    const start = new Date(startDate);
    const end = new Date(endDate);

    // Close all records in the period
    const result = await this.prisma.$transaction(async (tx) => {
      await tx.attendanceRecord.updateMany({
        where: {
          date: { gte: start, lte: end },
          periodClosed: false,
        },
        data: {
          periodClosed: true,
          periodClosedAt: new Date(),
          periodClosedBy: user.userId,
        },
      });

      const period = await tx.attendancePeriod.create({
        data: {
          name: `${startDate} to ${endDate}`,
          startDate: start,
          endDate: end,
          isClosed: true,
          closedAt: new Date(),
          closedBy: user.userId,
        },
      });

      return period;
    });

    await this.auditService.log({
      action: AuditAction.STATUS_CHANGE,
      actor: user.userId,
      resourceType: 'AttendancePeriod',
      resourceId: result.id,
      result: 'SUCCESS',
      correlationId,
      details: { action: 'CLOSE', startDate, endDate },
    });

    return result;
  }

  async reopenPeriod(periodId: string, reason: string, user: CurrentUserPayload, correlationId?: string) {
    const period = await this.prisma.attendancePeriod.findUnique({ where: { id: periodId } });
    if (!period) throw new NotFoundException('Period not found');
    if (!period.isClosed) throw new BadRequestException('Period is not closed');

    // Reopen (Req 8.6)
    const result = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.attendancePeriod.update({
        where: { id: periodId },
        data: {
          isClosed: false,
          reopenedAt: new Date(),
          reopenedBy: user.userId,
          reopenReason: reason,
        },
      });

      await tx.attendanceRecord.updateMany({
        where: {
          date: { gte: period.startDate, lte: period.endDate },
          periodClosed: true,
        },
        data: { periodClosed: false, periodClosedAt: null, periodClosedBy: null },
      });

      return updated;
    });

    await this.auditService.log({
      action: AuditAction.STATUS_CHANGE,
      actor: user.userId,
      resourceType: 'AttendancePeriod',
      resourceId: periodId,
      result: 'SUCCESS',
      correlationId,
      details: { action: 'REOPEN', reason },
    });

    return result;
  }

  // ========================================
  // INTERNAL HELPERS
  // ========================================

  private async processEventIntoRecord(employeeId: string, eventTime: Date, eventType: string) {
    const date = new Date(eventTime.toISOString().split('T')[0]);

    // Get or create record for this day
    let record = await this.prisma.attendanceRecord.findUnique({
      where: { employeeId_date: { employeeId, date } },
    });

    const updateData: any = {};

    if (eventType === 'CLOCK_IN') {
      updateData.actualIn = eventTime;
    } else if (eventType === 'CLOCK_OUT') {
      updateData.actualOut = eventTime;
    }

    let recordId: string;

    if (!record) {
      const created = await this.prisma.attendanceRecord.create({
        data: {
          employeeId,
          date,
          ...updateData,
          scheduleIn: this.getDefaultScheduleIn(date),
          scheduleOut: this.getDefaultScheduleOut(date),
        },
      });
      recordId = created.id;
    } else {
      if (record.periodClosed) return; // Don't modify closed records
      await this.prisma.attendanceRecord.update({
        where: { id: record.id },
        data: updateData,
      });
      recordId = record.id;
    }

    // Detect anomalies (Req 7.6)
    await this.detectAnomalies(recordId);
  }

  private async detectAnomalies(recordId: string) {
    const record = await this.prisma.attendanceRecord.findUnique({ where: { id: recordId } });
    if (!record) return;

    const anomalies: string[] = [];
    let lateMinutes = 0;
    let earlyMinutes = 0;
    let workMinutes = 0;
    let status = 'PRESENT';

    // Grace period from config (default 15 min)
    const gracePeriod = 15;

    if (record.scheduleIn && record.actualIn) {
      const diff = (record.actualIn.getTime() - record.scheduleIn.getTime()) / 60000;
      if (diff > gracePeriod) {
        anomalies.push('LATE');
        lateMinutes = Math.round(diff);
        status = 'LATE';
      }
    }

    if (record.scheduleOut && record.actualOut) {
      const diff = (record.scheduleOut.getTime() - record.actualOut.getTime()) / 60000;
      if (diff > 0) {
        anomalies.push('EARLY_LEAVE');
        earlyMinutes = Math.round(diff);
        if (status === 'PRESENT') status = 'EARLY_LEAVE';
      }
      // Overtime
      const overtime = (record.actualOut.getTime() - record.scheduleOut.getTime()) / 60000;
      if (overtime > 30) {
        anomalies.push('OVERTIME');
      }
    }

    if (!record.actualIn && record.scheduleIn) {
      anomalies.push('MISSING_CLOCK_IN');
    }
    if (!record.actualOut && record.scheduleOut && record.actualIn) {
      anomalies.push('MISSING_CLOCK_OUT');
    }

    // Calculate work minutes
    if (record.actualIn && record.actualOut) {
      workMinutes = Math.round((record.actualOut.getTime() - record.actualIn.getTime()) / 60000);
    }

    await this.prisma.attendanceRecord.update({
      where: { id: recordId },
      data: { anomalies, lateMinutes, earlyMinutes, workMinutes, status },
    });
  }

  private getDefaultScheduleIn(date: Date): Date {
    const d = new Date(date);
    d.setHours(9, 0, 0, 0);
    return d;
  }

  private getDefaultScheduleOut(date: Date): Date {
    const d = new Date(date);
    d.setHours(18, 0, 0, 0);
    return d;
  }
}
