import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { RbacService } from '../rbac/rbac.service';
import { AuditService } from '../audit/audit.service';
import { CurrentUserPayload } from '../../common/decorators/current-user.decorator';
import { AuditAction } from '../../common/enums';

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly rbacService: RbacService,
    private readonly auditService: AuditService,
  ) {}

  /**
   * Employee Report (Req 12.1)
   */
  async employeeReport(user: CurrentUserPayload, filters: {
    departmentId?: string;
    status?: string;
    hireDateFrom?: string;
    hireDateTo?: string;
  }) {
    const scopeFilter = await this.rbacService.buildEmployeeFilter(user);
    const where: any = { ...scopeFilter };
    if (filters.departmentId) where.departmentId = filters.departmentId;
    if (filters.status) where.status = filters.status;
    if (filters.hireDateFrom || filters.hireDateTo) {
      where.hireDate = {};
      if (filters.hireDateFrom) where.hireDate.gte = new Date(filters.hireDateFrom);
      if (filters.hireDateTo) where.hireDate.lte = new Date(filters.hireDateTo);
    }

    const sensitiveFields = this.rbacService.getSensitiveFieldsToExclude(user);
    const employees = await this.prisma.employee.findMany({
      where,
      include: { department: { select: { name: true, code: true } } },
      orderBy: { employeeCode: 'asc' },
    });

    // Mask sensitive fields (Req 12.5)
    const result = employees.map((emp) => {
      const data: any = { ...emp };
      for (const field of sensitiveFields) {
        delete data[field];
      }
      return data;
    });

    await this.auditService.log({
      action: AuditAction.EXPORT,
      actor: user.userId,
      resourceType: 'Report',
      result: 'SUCCESS',
      details: { type: 'EMPLOYEE_REPORT', filters, count: result.length, asOf: new Date().toISOString() },
    });

    return { asOf: new Date().toISOString(), filters, total: result.length, data: result };
  }

  /**
   * Leave Report (Req 12.2)
   */
  async leaveReport(user: CurrentUserPayload, filters: {
    year?: number;
    departmentId?: string;
    leaveTypeId?: string;
    status?: string;
  }) {
    const scopeFilter = await this.rbacService.buildEmployeeFilter(user);
    const year = filters.year || new Date().getFullYear();

    // Balance summary
    const where: any = { year, employee: scopeFilter };
    if (filters.leaveTypeId) where.leaveTypeId = filters.leaveTypeId;

    const balances = await this.prisma.leaveBalance.findMany({
      where,
      include: {
        employee: { select: { employeeCode: true, firstName: true, lastName: true, departmentId: true } },
        leaveType: { select: { code: true, name: true } },
      },
    });

    // Request summary
    const requestWhere: any = {
      employee: scopeFilter,
      startDate: { gte: new Date(`${year}-01-01`) },
      endDate: { lte: new Date(`${year}-12-31`) },
    };
    if (filters.status) requestWhere.status = filters.status;

    const requests = await this.prisma.leaveRequest.findMany({
      where: requestWhere,
      include: {
        employee: { select: { employeeCode: true, firstName: true, lastName: true } },
        leaveType: { select: { code: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    await this.auditService.log({
      action: AuditAction.EXPORT,
      actor: user.userId,
      resourceType: 'Report',
      result: 'SUCCESS',
      details: { type: 'LEAVE_REPORT', filters, asOf: new Date().toISOString() },
    });

    return {
      asOf: new Date().toISOString(),
      filters: { ...filters, year },
      balanceSummary: balances.map((b) => ({
        employee: b.employee,
        leaveType: b.leaveType,
        entitlement: Number(b.entitlement),
        used: Number(b.used),
        pending: Number(b.pending),
        available: Number(b.entitlement) + Number(b.carried) + Number(b.adjustment) - Number(b.used) - Number(b.pending),
      })),
      requests,
    };
  }

  /**
   * Attendance Report (Req 12.3)
   */
  async attendanceReport(user: CurrentUserPayload, filters: {
    dateFrom: string;
    dateTo: string;
    departmentId?: string;
    employeeId?: string;
  }) {
    const scopeFilter = await this.rbacService.buildEmployeeFilter(user);
    const where: any = {
      date: { gte: new Date(filters.dateFrom), lte: new Date(filters.dateTo) },
      employee: scopeFilter,
    };
    if (filters.employeeId) where.employeeId = filters.employeeId;

    const records = await this.prisma.attendanceRecord.findMany({
      where,
      include: {
        employee: { select: { employeeCode: true, firstName: true, lastName: true, departmentId: true } },
      },
      orderBy: [{ employeeId: 'asc' }, { date: 'asc' }],
    });

    // Summary stats
    const summary = {
      totalRecords: records.length,
      present: records.filter((r) => r.status === 'PRESENT').length,
      late: records.filter((r) => r.anomalies.includes('LATE')).length,
      absent: records.filter((r) => r.status === 'ABSENT').length,
      totalLateMinutes: records.reduce((sum, r) => sum + r.lateMinutes, 0),
      totalOvertimeMinutes: records.reduce((sum, r) => sum + r.overtimeMinutes, 0),
    };

    await this.auditService.log({
      action: AuditAction.EXPORT,
      actor: user.userId,
      resourceType: 'Report',
      result: 'SUCCESS',
      details: { type: 'ATTENDANCE_REPORT', filters, asOf: new Date().toISOString() },
    });

    return {
      asOf: new Date().toISOString(),
      filters,
      summary,
      data: records,
    };
  }
}
