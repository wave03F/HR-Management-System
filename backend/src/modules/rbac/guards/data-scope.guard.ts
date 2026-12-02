import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { RbacService } from '../rbac.service';

/**
 * Guard that checks DataScope for employee-related endpoints (Req 2.5).
 * Expects the target employee ID to be in request params as 'employeeId' or 'id'.
 * If no target employee param found, allows through (let service handle filtering).
 */
@Injectable()
export class DataScopeGuard implements CanActivate {
  constructor(private readonly rbacService: RbacService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException('Access denied');
    }

    // Look for target employee ID in params
    const targetEmployeeId =
      request.params?.employeeId || request.params?.id;

    // If no specific target, let the service handle filtering
    if (!targetEmployeeId) {
      return true;
    }

    const canAccess = await this.rbacService.canAccessEmployee(
      user,
      targetEmployeeId,
    );

    if (!canAccess) {
      // Req 2.5: Don't reveal the record exists
      throw new ForbiddenException('Access denied');
    }

    return true;
  }
}
