import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CurrentUserPayload } from '../../common/decorators/current-user.decorator';
import { DataScope } from '../../common/enums';

@Injectable()
export class RbacService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Check if the user has a specific permission code.
   * Fetches from DB to get real-time permissions (Req 2.4).
   */
  async hasPermission(userId: string, permissionCode: string): Promise<boolean> {
    const count = await this.prisma.rolePermission.count({
      where: {
        permission: { code: permissionCode },
        role: {
          users: {
            some: {
              userId,
              OR: [
                { expiresAt: null },
                { expiresAt: { gt: new Date() } },
              ],
            },
          },
        },
      },
    });
    return count > 0;
  }

  /**
   * Check if user has any of the specified roles.
   */
  async hasRole(userId: string, roleNames: string[]): Promise<boolean> {
    const count = await this.prisma.userRole.count({
      where: {
        userId,
        role: { name: { in: roleNames } },
        OR: [
          { expiresAt: null },
          { expiresAt: { gt: new Date() } },
        ],
      },
    });
    return count > 0;
  }

  /**
   * Get the most permissive DataScope for a user.
   * Priority: ORGANIZATION > DEPARTMENT > TEAM > SELF
   */
  getEffectiveDataScope(user: CurrentUserPayload): DataScope {
    const scopePriority: Record<string, number> = {
      ORGANIZATION: 4,
      DEPARTMENT: 3,
      TEAM: 2,
      SELF: 1,
    };

    let maxScope = DataScope.SELF;
    let maxPriority = 0;

    for (const ds of user.dataScopes) {
      const priority = scopePriority[ds.scope] || 0;
      if (priority > maxPriority) {
        maxPriority = priority;
        maxScope = ds.scope as DataScope;
      }
    }

    return maxScope;
  }

  /**
   * Get department IDs that a user can access based on their DataScope.
   * Returns null if user has ORGANIZATION scope (access all).
   */
  async getAccessibleDepartmentIds(
    user: CurrentUserPayload,
  ): Promise<string[] | null> {
    const scope = this.getEffectiveDataScope(user);

    switch (scope) {
      case DataScope.ORGANIZATION:
        return null; // All departments

      case DataScope.DEPARTMENT: {
        // Get departments explicitly assigned
        const deptIds = user.dataScopes
          .filter((ds) => ds.departmentId)
          .map((ds) => ds.departmentId!);

        if (deptIds.length === 0 && user.employeeId) {
          // Fallback to employee's own department
          const employee = await this.prisma.employee.findUnique({
            where: { id: user.employeeId },
            select: { departmentId: true },
          });
          if (employee?.departmentId) {
            deptIds.push(employee.departmentId);
          }
        }

        // Include child departments
        const allDeptIds = await this.getDepartmentWithChildren(deptIds);
        return allDeptIds;
      }

      case DataScope.TEAM: {
        // Get departments from user's DataScope assignments
        const deptIds = user.dataScopes
          .filter((ds) => ds.departmentId)
          .map((ds) => ds.departmentId!);

        if (deptIds.length === 0 && user.employeeId) {
          const employee = await this.prisma.employee.findUnique({
            where: { id: user.employeeId },
            select: { departmentId: true },
          });
          if (employee?.departmentId) {
            deptIds.push(employee.departmentId);
          }
        }
        return deptIds;
      }

      case DataScope.SELF:
      default:
        return []; // Empty means only self
    }
  }

  /**
   * Get subordinate employee IDs for managers.
   * Used for TEAM scope filtering.
   */
  async getSubordinateIds(employeeId: string): Promise<string[]> {
    const subordinates = await this.prisma.employee.findMany({
      where: { managerId: employeeId },
      select: { id: true },
    });
    return subordinates.map((s) => s.id);
  }

  /**
   * Build Prisma where clause for employee-related queries
   * based on user's DataScope (Req 2.1, 2.5).
   */
  async buildEmployeeFilter(
    user: CurrentUserPayload,
  ): Promise<Record<string, any>> {
    const scope = this.getEffectiveDataScope(user);

    switch (scope) {
      case DataScope.ORGANIZATION:
        return {}; // No filter

      case DataScope.DEPARTMENT: {
        const deptIds = await this.getAccessibleDepartmentIds(user);
        if (!deptIds) return {};
        return { departmentId: { in: deptIds } };
      }

      case DataScope.TEAM: {
        if (!user.employeeId) return { id: 'impossible-id' };
        const subordinateIds = await this.getSubordinateIds(user.employeeId);
        return { id: { in: [user.employeeId, ...subordinateIds] } };
      }

      case DataScope.SELF:
      default:
        if (!user.employeeId) return { id: 'impossible-id' };
        return { id: user.employeeId };
    }
  }

  /**
   * Check if user can access a specific employee record (Req 2.5).
   */
  async canAccessEmployee(
    user: CurrentUserPayload,
    targetEmployeeId: string,
  ): Promise<boolean> {
    const scope = this.getEffectiveDataScope(user);

    switch (scope) {
      case DataScope.ORGANIZATION:
        return true;

      case DataScope.DEPARTMENT: {
        const deptIds = await this.getAccessibleDepartmentIds(user);
        if (!deptIds) return true;
        const employee = await this.prisma.employee.findUnique({
          where: { id: targetEmployeeId },
          select: { departmentId: true },
        });
        return !!employee?.departmentId && deptIds.includes(employee.departmentId);
      }

      case DataScope.TEAM: {
        if (!user.employeeId) return false;
        if (user.employeeId === targetEmployeeId) return true;
        const subordinateIds = await this.getSubordinateIds(user.employeeId);
        return subordinateIds.includes(targetEmployeeId);
      }

      case DataScope.SELF:
      default:
        return user.employeeId === targetEmployeeId;
    }
  }

  /**
   * Determine which fields the user can read for employee data (Req 3.4, 3.8).
   * Returns fields to exclude (sensitive fields for unauthorized users).
   */
  getSensitiveFieldsToExclude(user: CurrentUserPayload): string[] {
    const hasHrPermission = user.roles.some((r) =>
      ['HR', 'SYSTEM_ADMIN'].includes(r),
    );

    if (hasHrPermission) return [];

    // Non-HR users cannot see these fields
    return ['nationalId', 'dateOfBirth', 'address'];
  }

  /**
   * Check if user can grant a role (Req 2.8).
   * A user cannot grant permissions higher than what they themselves have authority to grant.
   */
  async canAssignRole(
    assignerUserId: string,
    roleId: string,
  ): Promise<boolean> {
    // Check if assigner has user:manage permission
    const hasManage = await this.hasPermission(assignerUserId, 'user:manage');
    if (!hasManage) return false;

    // System roles can only be assigned by SYSTEM_ADMIN
    const targetRole = await this.prisma.role.findUnique({
      where: { id: roleId },
    });
    if (!targetRole) return false;

    if (targetRole.isSystem) {
      return this.hasRole(assignerUserId, ['SYSTEM_ADMIN']);
    }

    return true;
  }

  /**
   * Get all department IDs including children recursively.
   */
  private async getDepartmentWithChildren(
    parentIds: string[],
  ): Promise<string[]> {
    if (parentIds.length === 0) return [];

    const allIds = [...parentIds];
    let currentLevel = parentIds;

    // Max 10 levels of hierarchy to prevent infinite loop
    for (let i = 0; i < 10; i++) {
      const children = await this.prisma.department.findMany({
        where: { parentId: { in: currentLevel } },
        select: { id: true },
      });

      if (children.length === 0) break;

      const childIds = children.map((c) => c.id);
      allIds.push(...childIds);
      currentLevel = childIds;
    }

    return [...new Set(allIds)];
  }
}
