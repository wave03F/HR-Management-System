import {
  Injectable,
  ConflictException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { RbacService } from '../rbac/rbac.service';
import { AuditService } from '../audit/audit.service';
import { CurrentUserPayload } from '../../common/decorators/current-user.decorator';
import { AuditAction } from '../../common/enums';
import { CreateEmployeeDto } from './dto/create-employee.dto';
import { UpdateEmployeeDto } from './dto/update-employee.dto';
import { SearchEmployeeDto } from './dto/search-employee.dto';
import { ChangeStatusDto } from './dto/change-status.dto';
import { PaginatedResponseDto } from '../../common/dto/pagination.dto';

// Valid state transitions (Req 6.2: State_Transition)
const VALID_STATUS_TRANSITIONS: Record<string, string[]> = {
  PENDING: ['ACTIVE', 'TERMINATED'],
  ACTIVE: ['SUSPENDED', 'TERMINATED'],
  SUSPENDED: ['ACTIVE', 'TERMINATED'],
  TERMINATED: ['ACTIVE'], // rehire flow
};

@Injectable()
export class EmployeesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly rbacService: RbacService,
    private readonly auditService: AuditService,
  ) {}

  /**
   * Create a new employee (Req 3.1, 3.2)
   */
  async create(
    dto: CreateEmployeeDto,
    user: CurrentUserPayload,
    correlationId?: string,
  ) {
    // Check for duplicate employee code (Req 3.2)
    const existing = await this.prisma.employee.findUnique({
      where: { employeeCode: dto.employeeCode },
    });
    if (existing) {
      throw new ConflictException(
        `Employee code ${dto.employeeCode} already exists`,
      );
    }

    const employee = await this.prisma.employee.create({
      data: {
        employeeCode: dto.employeeCode,
        firstName: dto.firstName,
        lastName: dto.lastName,
        firstNameTh: dto.firstNameTh,
        lastNameTh: dto.lastNameTh,
        email: dto.email,
        phone: dto.phone,
        nationalId: dto.nationalId,
        dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : undefined,
        gender: dto.gender,
        address: dto.address,
        hireDate: new Date(dto.hireDate),
        positionTitle: dto.positionTitle,
        departmentId: dto.departmentId,
        managerId: dto.managerId,
        status: 'PENDING',
      },
      include: { department: true, manager: { select: { id: true, firstName: true, lastName: true } } },
    });

    await this.auditService.log({
      action: AuditAction.CREATE,
      actor: user.userId,
      resourceType: 'Employee',
      resourceId: employee.id,
      result: 'SUCCESS',
      correlationId,
      newValues: { employeeCode: dto.employeeCode, firstName: dto.firstName, lastName: dto.lastName },
    });

    return employee;
  }

  /**
   * Search employees with pagination and DataScope filtering (Req 3.3, 3.7)
   */
  async search(
    dto: SearchEmployeeDto,
    user: CurrentUserPayload,
  ): Promise<PaginatedResponseDto<any>> {
    // Build DataScope filter
    const scopeFilter = await this.rbacService.buildEmployeeFilter(user);

    // Build search conditions
    const where: any = { ...scopeFilter };

    if (dto.employeeCode) {
      where.employeeCode = { contains: dto.employeeCode, mode: 'insensitive' };
    }
    if (dto.departmentId) {
      where.departmentId = dto.departmentId;
    }
    if (dto.status) {
      where.status = dto.status;
    }
    if (dto.hireDateFrom || dto.hireDateTo) {
      where.hireDate = {};
      if (dto.hireDateFrom) where.hireDate.gte = new Date(dto.hireDateFrom);
      if (dto.hireDateTo) where.hireDate.lte = new Date(dto.hireDateTo);
    }
    if (dto.search) {
      where.OR = [
        { firstName: { contains: dto.search, mode: 'insensitive' } },
        { lastName: { contains: dto.search, mode: 'insensitive' } },
        { firstNameTh: { contains: dto.search, mode: 'insensitive' } },
        { lastNameTh: { contains: dto.search, mode: 'insensitive' } },
        { employeeCode: { contains: dto.search, mode: 'insensitive' } },
      ];
    }

    // Determine fields to exclude (Req 3.8)
    const sensitiveFields = this.rbacService.getSensitiveFieldsToExclude(user);
    const selectFields = this.buildSelectFields(sensitiveFields);

    const sortBy = dto.sortBy || 'createdAt';
    const sortOrder = dto.sortOrder || 'desc';

    const [data, total] = await Promise.all([
      this.prisma.employee.findMany({
        where,
        select: selectFields,
        skip: dto.skip,
        take: dto.limit,
        orderBy: { [sortBy]: sortOrder },
      }),
      this.prisma.employee.count({ where }),
    ]);

    return new PaginatedResponseDto(data, total, dto.page, dto.limit);
  }

  /**
   * Get a single employee by ID (Req 3.3, 3.4)
   */
  async findOne(
    id: string,
    user: CurrentUserPayload,
  ) {
    // DataScope check
    const canAccess = await this.rbacService.canAccessEmployee(user, id);
    if (!canAccess) {
      throw new NotFoundException('Employee not found');
    }

    const sensitiveFields = this.rbacService.getSensitiveFieldsToExclude(user);
    const selectFields = this.buildSelectFields(sensitiveFields);

    const employee = await this.prisma.employee.findUnique({
      where: { id },
      select: {
        ...selectFields,
        department: true,
        manager: { select: { id: true, firstName: true, lastName: true, employeeCode: true } },
      },
    });

    if (!employee) {
      throw new NotFoundException('Employee not found');
    }

    return employee;
  }

  /**
   * Update employee with versioned history (Req 4.1, 4.6, 4.7)
   */
  async update(
    id: string,
    dto: UpdateEmployeeDto,
    user: CurrentUserPayload,
    correlationId?: string,
  ) {
    // DataScope check
    const canAccess = await this.rbacService.canAccessEmployee(user, id);
    if (!canAccess) {
      throw new NotFoundException('Employee not found');
    }

    const existing = await this.prisma.employee.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Employee not found');
    }

    // Optimistic concurrency check (Req 4.6)
    if (existing.version !== dto.version) {
      throw new ConflictException(
        'Record has been modified by another user. Please refresh and try again.',
      );
    }

    const effectiveDate = dto.effectiveDate
      ? new Date(dto.effectiveDate)
      : new Date();

    // Build update data and track changes for history
    const updateData: any = { version: existing.version + 1 };
    const historyEntries: any[] = [];
    const previousValues: any = {};
    const newValues: any = {};

    const fieldsToUpdate = [
      'firstName', 'lastName', 'firstNameTh', 'lastNameTh',
      'email', 'phone', 'nationalId', 'dateOfBirth',
      'gender', 'address', 'positionTitle', 'departmentId', 'managerId',
    ];

    for (const field of fieldsToUpdate) {
      const newVal = (dto as any)[field];
      if (newVal !== undefined) {
        const oldVal = (existing as any)[field];
        const oldStr = oldVal instanceof Date ? oldVal.toISOString() : String(oldVal ?? '');
        const newStr = field === 'dateOfBirth' && newVal ? new Date(newVal).toISOString() : String(newVal ?? '');

        if (oldStr !== newStr) {
          updateData[field] = field === 'dateOfBirth' && newVal ? new Date(newVal) : newVal;
          previousValues[field] = oldVal;
          newValues[field] = newVal;

          historyEntries.push({
            employeeId: id,
            fieldName: field,
            oldValue: oldStr || null,
            newValue: newStr || null,
            effectiveDate,
            changedBy: user.userId,
            changeReason: dto.changeReason || null,
            version: existing.version + 1,
          });
        }
      }
    }

    if (historyEntries.length === 0) {
      return existing;
    }

    // Execute update and history in transaction (Req 17.3)
    const result = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.employee.update({
        where: { id, version: existing.version }, // double-check version
        data: updateData,
        include: { department: true, manager: { select: { id: true, firstName: true, lastName: true } } },
      });

      await tx.employeeHistory.createMany({ data: historyEntries });

      return updated;
    });

    await this.auditService.log({
      action: AuditAction.UPDATE,
      actor: user.userId,
      resourceType: 'Employee',
      resourceId: id,
      result: 'SUCCESS',
      correlationId,
      previousValues,
      newValues,
    });

    return result;
  }

  /**
   * Change employment status with state transition validation (Req 4.3, 4.4)
   */
  async changeStatus(
    id: string,
    dto: ChangeStatusDto,
    user: CurrentUserPayload,
    correlationId?: string,
  ) {
    const existing = await this.prisma.employee.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Employee not found');
    }

    // Optimistic concurrency (Req 4.6)
    if (existing.version !== dto.version) {
      throw new ConflictException(
        'Record has been modified by another user. Please refresh and try again.',
      );
    }

    // Validate state transition (Req 4.3)
    const allowedTransitions = VALID_STATUS_TRANSITIONS[existing.status] || [];
    if (!allowedTransitions.includes(dto.newStatus)) {
      throw new BadRequestException(
        `Cannot transition from ${existing.status} to ${dto.newStatus}`,
      );
    }

    const effectiveDate = new Date(dto.effectiveDate);
    const updateData: any = {
      status: dto.newStatus,
      version: existing.version + 1,
    };

    // Req 4.4: If TERMINATED, set terminationDate
    if (dto.newStatus === 'TERMINATED') {
      updateData.terminationDate = effectiveDate;
    }

    // If rehire (TERMINATED -> ACTIVE), clear terminationDate
    if (existing.status === 'TERMINATED' && dto.newStatus === 'ACTIVE') {
      updateData.terminationDate = null;
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.employee.update({
        where: { id, version: existing.version },
        data: updateData,
      });

      // Record history
      await tx.employeeHistory.create({
        data: {
          employeeId: id,
          fieldName: 'status',
          oldValue: existing.status,
          newValue: dto.newStatus,
          effectiveDate,
          changedBy: user.userId,
          changeReason: dto.reason || null,
          version: existing.version + 1,
        },
      });

      // Req 4.4: Disable login when TERMINATED
      if (dto.newStatus === 'TERMINATED') {
        await tx.user.updateMany({
          where: { employeeId: id },
          data: { isActive: false },
        });
      }

      // Re-activate login on rehire
      if (existing.status === 'TERMINATED' && dto.newStatus === 'ACTIVE') {
        await tx.user.updateMany({
          where: { employeeId: id },
          data: { isActive: true },
        });
      }

      return updated;
    });

    await this.auditService.log({
      action: AuditAction.STATUS_CHANGE,
      actor: user.userId,
      resourceType: 'Employee',
      resourceId: id,
      result: 'SUCCESS',
      correlationId,
      previousValues: { status: existing.status },
      newValues: { status: dto.newStatus },
      details: { reason: dto.reason, effectiveDate: dto.effectiveDate },
    });

    return result;
  }

  /**
   * Get employee change history (Req 4.7)
   */
  async getHistory(
    id: string,
    user: CurrentUserPayload,
    page: number = 1,
    limit: number = 20,
  ) {
    const canAccess = await this.rbacService.canAccessEmployee(user, id);
    if (!canAccess) {
      throw new NotFoundException('Employee not found');
    }

    const [data, total] = await Promise.all([
      this.prisma.employeeHistory.findMany({
        where: { employeeId: id },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.employeeHistory.count({ where: { employeeId: id } }),
    ]);

    return new PaginatedResponseDto(data, total, page, limit);
  }

  /**
   * Build select fields, excluding sensitive data for unauthorized users.
   */
  private buildSelectFields(sensitiveFields: string[]): Record<string, boolean> {
    const allFields: Record<string, boolean> = {
      id: true,
      employeeCode: true,
      firstName: true,
      lastName: true,
      firstNameTh: true,
      lastNameTh: true,
      email: true,
      phone: true,
      nationalId: true,
      dateOfBirth: true,
      gender: true,
      address: true,
      hireDate: true,
      terminationDate: true,
      status: true,
      positionTitle: true,
      departmentId: true,
      managerId: true,
      version: true,
      createdAt: true,
      updatedAt: true,
    };

    for (const field of sensitiveFields) {
      allFields[field] = false;
    }

    return allFields;
  }
}
