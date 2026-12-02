import {
  Injectable,
  UnauthorizedException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';
import { PrismaService } from '../../prisma/prisma.service';
import { UsersService } from '../users/users.service';
import { AuditService } from '../audit/audit.service';
import { AuditAction } from '../../common/enums';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly usersService: UsersService,
    private readonly auditService: AuditService,
  ) {}

  async login(loginDto: LoginDto, correlationId?: string) {
    const { email, password } = loginDto;

    // Do not reveal if account exists
    const user = await this.usersService.findByEmail(email);

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Check lockout
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      await this.auditService.log({
        action: AuditAction.LOGIN_FAILED,
        actor: user.id,
        resourceType: 'User',
        resourceId: user.id,
        result: 'ACCOUNT_LOCKED',
        correlationId,
      });
      throw new UnauthorizedException('Invalid credentials');
    }

    // Check account status
    if (!user.isActive) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Validate password
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      const maxAttempts = this.configService.get<number>(
        'MAX_LOGIN_ATTEMPTS',
        5,
      );
      const newAttempts = user.loginAttempts + 1;
      let lockedUntil: Date | undefined;

      if (newAttempts >= maxAttempts) {
        const lockoutDuration = this.configService.get<number>(
          'LOGIN_LOCKOUT_DURATION',
          900000,
        );
        lockedUntil = new Date(Date.now() + lockoutDuration);
      }

      await this.usersService.updateLoginAttempts(
        user.id,
        newAttempts,
        lockedUntil,
      );

      await this.auditService.log({
        action: AuditAction.LOGIN_FAILED,
        actor: user.id,
        resourceType: 'User',
        resourceId: user.id,
        result: 'INVALID_CREDENTIALS',
        correlationId,
      });

      throw new UnauthorizedException('Invalid credentials');
    }

    // Reset login attempts on success
    await this.usersService.resetLoginAttempts(user.id);

    // Create token family
    const tokenFamily = uuidv4();
    const tokens = await this.generateTokens(user, tokenFamily);

    // Store refresh token
    await this.prisma.refreshToken.create({
      data: {
        token: tokens.refreshToken,
        userId: user.id,
        tokenFamily,
        expiresAt: new Date(
          Date.now() + this.getRefreshTokenTTL(),
        ),
      },
    });

    await this.auditService.log({
      action: AuditAction.LOGIN,
      actor: user.id,
      resourceType: 'User',
      resourceId: user.id,
      result: 'SUCCESS',
      correlationId,
    });

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      user: {
        id: user.id,
        email: user.email,
        roles: user.roles.map((r: any) => r.role.name),
      },
    };
  }

  async refreshTokens(
    userId: string,
    refreshToken: string,
    tokenFamily: string,
    correlationId?: string,
  ) {
    // Find existing refresh token
    const storedToken = await this.prisma.refreshToken.findFirst({
      where: { token: refreshToken, userId },
    });

    if (!storedToken) {
      // Token reuse detection - revoke entire family
      await this.prisma.refreshToken.updateMany({
        where: { tokenFamily, revokedAt: null },
        data: { revokedAt: new Date() },
      });

      await this.auditService.log({
        action: AuditAction.TOKEN_REVOKED,
        actor: userId,
        resourceType: 'TokenFamily',
        resourceId: tokenFamily,
        result: 'REUSE_DETECTED',
        correlationId,
      });

      throw new ForbiddenException('Refresh token reuse detected');
    }

    if (storedToken.revokedAt) {
      // Already revoked - possible reuse
      await this.prisma.refreshToken.updateMany({
        where: { tokenFamily, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new ForbiddenException('Refresh token reuse detected');
    }

    if (storedToken.expiresAt < new Date()) {
      throw new UnauthorizedException('Refresh token expired');
    }

    // Revoke old token
    await this.prisma.refreshToken.update({
      where: { id: storedToken.id },
      data: { revokedAt: new Date() },
    });

    // Get user with roles
    const user = await this.usersService.findById(userId);
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Account is disabled');
    }

    // Generate new tokens in the same family
    const tokens = await this.generateTokens(user, tokenFamily);

    // Store new refresh token
    await this.prisma.refreshToken.create({
      data: {
        token: tokens.refreshToken,
        userId: user.id,
        tokenFamily,
        expiresAt: new Date(
          Date.now() + this.getRefreshTokenTTL(),
        ),
      },
    });

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  }

  async logout(userId: string, refreshToken?: string, correlationId?: string) {
    if (refreshToken) {
      // Revoke specific token and its family
      const token = await this.prisma.refreshToken.findFirst({
        where: { token: refreshToken, userId },
      });
      if (token) {
        await this.prisma.refreshToken.updateMany({
          where: { tokenFamily: token.tokenFamily, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
    } else {
      // Revoke all tokens
      await this.prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    await this.auditService.log({
      action: AuditAction.LOGOUT,
      actor: userId,
      resourceType: 'User',
      resourceId: userId,
      result: 'SUCCESS',
      correlationId,
    });

    return { message: 'Logged out successfully' };
  }

  async revokeAllSessions(userId: string, correlationId?: string) {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    await this.auditService.log({
      action: AuditAction.TOKEN_REVOKED,
      actor: userId,
      resourceType: 'User',
      resourceId: userId,
      result: 'ALL_SESSIONS_REVOKED',
      correlationId,
    });

    return { message: 'All sessions revoked' };
  }

  private async generateTokens(user: any, tokenFamily: string) {
    const roles = user.roles.map((r: any) => r.role.name);
    const dataScopes = user.roles.map((r: any) => ({
      roleId: r.role.id,
      scope: r.dataScope || 'SELF',
      departmentId: r.departmentId,
    }));

    const jwtPayload = {
      sub: user.id,
      email: user.email,
      roles,
      dataScopes,
    };

    const accessToken = this.jwtService.sign(jwtPayload);

    const refreshToken = this.jwtService.sign(
      { sub: user.id, email: user.email, tokenFamily },
      {
        secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
        expiresIn: this.configService.get<string>(
          'JWT_REFRESH_EXPIRATION',
          '7d',
        ),
      },
    );

    return { accessToken, refreshToken };
  }

  private getRefreshTokenTTL(): number {
    const expiration = this.configService.get<string>(
      'JWT_REFRESH_EXPIRATION',
      '7d',
    );
    const match = expiration.match(/^(\d+)([dhms])$/);
    if (!match) return 7 * 24 * 60 * 60 * 1000;
    const value = parseInt(match[1]);
    const unit = match[2];
    switch (unit) {
      case 'd':
        return value * 24 * 60 * 60 * 1000;
      case 'h':
        return value * 60 * 60 * 1000;
      case 'm':
        return value * 60 * 1000;
      case 's':
        return value * 1000;
      default:
        return 7 * 24 * 60 * 60 * 1000;
    }
  }
}
