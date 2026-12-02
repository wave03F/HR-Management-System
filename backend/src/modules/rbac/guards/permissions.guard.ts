import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PERMISSIONS_KEY } from '../../../common/decorators/permissions.decorator';
import { RbacService } from '../rbac.service';

/**
 * Guard that checks if the current user has the required permissions (Req 2.1, 2.2).
 * Deny by default if no explicit permission allows the action.
 */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly rbacService: RbacService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    // If no permissions specified, allow (auth-only endpoint)
    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException('Access denied');
    }

    // Check each required permission - user needs at least one
    for (const permission of requiredPermissions) {
      const hasPermission = await this.rbacService.hasPermission(
        user.userId,
        permission,
      );
      if (hasPermission) {
        return true;
      }
    }

    throw new ForbiddenException('Insufficient permissions');
  }
}
