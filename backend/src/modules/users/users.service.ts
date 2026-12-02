import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findByEmail(email: string) {
    return this.prisma.user.findUnique({
      where: { email },
      include: {
        roles: {
          include: {
            role: {
              include: {
                permissions: {
                  include: { permission: true },
                },
              },
            },
          },
        },
      },
    });
  }

  async findById(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
      include: {
        roles: {
          include: {
            role: {
              include: {
                permissions: {
                  include: { permission: true },
                },
              },
            },
          },
        },
      },
    });
  }

  async updateLoginAttempts(id: string, attempts: number, lockedUntil?: Date) {
    return this.prisma.user.update({
      where: { id },
      data: { loginAttempts: attempts, lockedUntil },
    });
  }

  async resetLoginAttempts(id: string) {
    return this.prisma.user.update({
      where: { id },
      data: { loginAttempts: 0, lockedUntil: null, lastLoginAt: new Date() },
    });
  }
}
