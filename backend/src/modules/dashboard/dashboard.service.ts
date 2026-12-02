import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { RbacService } from '../rbac/rbac.service';
import { CurrentUserPayload } from '../../common/decorators/current-user.decorator';

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly rbacService: RbacService,
  ) {}

  /**
   * Get dashboard data based on user's role and DataScope (Req 11.1-11.7)
   */
  async getDashboard(user: CurrentUserPayload) {
    const scope = this.rbacService.getEffectiveDataScope(user);
    const employeeFilter = await this.rbacService.buildEmployeeFilter(user);
    const now = new Date();
    const today = new Date(now.toISOString().split('T')[0]);

    const data: any = {
      asOf: now.toISOString(),
      scope,
    };

    // Employee summary
    if (user.roles.some((r) => ['HR', 'MANAGER', 'EXECUTIVE'].includes(r))) {
      const [totalEmployees, activeEmployees, pendingEmployees] = await Promise.all([
        this.prisma.employee.count({ where: { ...employeeFilter } }),
        this.prisma.employee.count({ where: { ...employeeFilter, status: 'ACTIVE' } }),
        this.prisma.employee.count({ where: { ...employeeFilter, status: 'PENDING' } }),
      ]);
      data.employees = { total: totalEmployees, active: activeEmployees, pending: pendingEmployees };
    }

    // Pending approvals (for managers/HR)
    if (user.roles.some((r) => ['HR', 'MANAGER'].includes(r)) && user.employeeId) {
      const [pendingLeave, pendingAdjustments] = await Promise.all([
        this.prisma.leaveRequest.count({
          where: { status: 'PENDING_APPROVAL', currentApprover: user.employeeId },
        }),
        this.prisma.attendanceAdjustment.count({
          where: { status: 'PENDING_APPROVAL', currentApprover: user.employeeId },
        }),
      ]);
      data.pendingApprovals = { leaveRequests: pendingLeave, adjustments: pendingAdjustments };
    }

    // My leave balance (for employees)
    if (user.employeeId) {
      const year = now.getFullYear();
      const balances = await this.prisma.leaveBalance.findMany({
        where: { employeeId: user.employeeId, year },
        include: { leaveType: { select: { code: true, name: true } } },
      });
      data.myLeaveBalance = balances.map((b) => ({
        type: b.leaveType.name,
        code: b.leaveType.code,
        entitlement: Number(b.entitlement),
        used: Number(b.used),
        pending: Number(b.pending),
        available: Number(b.entitlement) + Number(b.carried) + Number(b.adjustment) - Number(b.used) - Number(b.pending),
      }));
    }

    // Today's attendance summary (for managers/HR)
    if (user.roles.some((r) => ['HR', 'MANAGER', 'EXECUTIVE'].includes(r))) {
      const todayRecords = await this.prisma.attendanceRecord.groupBy({
        by: ['status'],
        where: { date: today, employee: employeeFilter },
        _count: { id: true },
      });
      data.todayAttendance = todayRecords.reduce(
        (acc, r) => ({ ...acc, [r.status]: r._count.id }),
        {} as Record<string, number>,
      );
    }

    // Leave requests on leave today
    if (user.roles.some((r) => ['HR', 'MANAGER'].includes(r))) {
      const onLeaveToday = await this.prisma.leaveRequest.count({
        where: {
          status: 'APPROVED',
          startDate: { lte: today },
          endDate: { gte: today },
          employee: employeeFilter,
        },
      });
      data.onLeaveToday = onLeaveToday;
    }

    // Unread notifications count
    const unreadNotifications = await this.prisma.notification.count({
      where: { userId: user.userId, readAt: null },
    });
    data.unreadNotifications = unreadNotifications;

    return data;
  }
}
