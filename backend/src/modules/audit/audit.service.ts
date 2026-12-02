import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async log(params: {
    action: string;
    actor: string;
    resourceType: string;
    resourceId?: string;
    result: string;
    correlationId?: string;
    details?: Record<string, any>;
    previousValues?: Record<string, any>;
    newValues?: Record<string, any>;
  }) {
    return this.prisma.auditLog.create({
      data: {
        action: params.action,
        actorId: params.actor,
        resourceType: params.resourceType,
        resourceId: params.resourceId,
        result: params.result,
        correlationId: params.correlationId,
        details: params.details as any,
        previousValues: params.previousValues as any,
        newValues: params.newValues as any,
      },
    });
  }

  async findAll(params: {
    page: number;
    limit: number;
    action?: string;
    actorId?: string;
    resourceType?: string;
    resourceId?: string;
    startDate?: Date;
    endDate?: Date;
    correlationId?: string;
  }) {
    const where: any = {};
    if (params.action) where.action = params.action;
    if (params.actorId) where.actorId = params.actorId;
    if (params.resourceType) where.resourceType = params.resourceType;
    if (params.resourceId) where.resourceId = params.resourceId;
    if (params.correlationId) where.correlationId = params.correlationId;
    if (params.startDate || params.endDate) {
      where.createdAt = {};
      if (params.startDate) where.createdAt.gte = params.startDate;
      if (params.endDate) where.createdAt.lte = params.endDate;
    }

    const [data, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        skip: (params.page - 1) * params.limit,
        take: params.limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    return { data, total, page: params.page, limit: params.limit };
  }
}
