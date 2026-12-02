import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../../../common/decorators/permissions.decorator';
import { RbacService } from '../rbac.service';

/**
 * Guard that checks if the current user has one of the required roles (Req 2.1).
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly rbacService: RbacService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    // If no roles specified, allow
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException('Access denied');
    }

    // Check from JWT payload first (faster)
    const hasRoleFromToken = user.roles?.some((role: string) =>
      requiredRoles.includes(role),
    );

    if (hasRoleFromToken) {
      return true;
    }

    // Fallback: check from DB for real-time accuracy (Req 2.4)
    const hasRole = await this.rbacService.hasRole(user.userId, requiredRoles);
    if (hasRole) {
      return true;
    }

    throw new ForbiddenException('Insufficient role');
  }
}
