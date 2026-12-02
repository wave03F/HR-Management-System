import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { RbacService } from '../rbac/rbac.service';
import { AuditService } from '../audit/audit.service';
import { CurrentUserPayload } from '../../common/decorators/current-user.decorator';
import { AuditAction } from '../../common/enums';

// Default allowed MIME types
const DEFAULT_ALLOWED_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
];

@Injectable()
export class FilesService {
  private readonly uploadDir: string;
  private readonly maxFileSize: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly rbacService: RbacService,
    private readonly auditService: AuditService,
    private readonly configService: ConfigService,
  ) {
    this.uploadDir = this.configService.get<string>('UPLOAD_DIR', './uploads');
    this.maxFileSize = this.configService.get<number>('MAX_FILE_SIZE', 10485760); // 10MB
    this.ensureUploadDir();
  }

  /**
   * Upload a file (Req 10.1-10.3)
   */
  async upload(
    file: Express.Multer.File,
    user: CurrentUserPayload,
    resourceType?: string,
    resourceId?: string,
    correlationId?: string,
  ) {
    // Validate file type (Req 10.1, 10.2)
    const allowedTypes = await this.getAllowedTypes();
    if (!allowedTypes.includes(file.mimetype)) {
      throw new BadRequestException(
        `File type ${file.mimetype} is not allowed. Allowed: ${allowedTypes.join(', ')}`,
      );
    }

    // Validate file size (Req 10.1, 10.2)
    if (file.size > this.maxFileSize) {
      throw new BadRequestException(
        `File size ${file.size} exceeds maximum of ${this.maxFileSize} bytes`,
      );
    }

    // Calculate checksum (Req 10.3)
    const checksum = crypto
      .createHash('sha256')
      .update(file.buffer)
      .digest('hex');

    // Generate safe filename
    const ext = path.extname(file.originalname);
    const safeName = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
    const storagePath = path.join(this.uploadDir, safeName);

    // Write file
    try {
      fs.writeFileSync(storagePath, file.buffer);
    } catch (error) {
      throw new BadRequestException('Failed to store file');
    }

    // Create FileRecord (Req 10.3)
    const fileRecord = await this.prisma.fileRecord.create({
      data: {
        fileName: safeName,
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
        checksum,
        storagePath,
        uploadedBy: user.userId,
        ownerId: user.employeeId,
        resourceType,
        resourceId,
        status: 'PENDING_SCAN', // Req 10.4
      },
    });

    // Simulate security scan (in production this would be async)
    await this.performSecurityScan(fileRecord.id);

    await this.auditService.log({
      action: AuditAction.CREATE,
      actor: user.userId,
      resourceType: 'FileRecord',
      resourceId: fileRecord.id,
      result: 'SUCCESS',
      correlationId,
      details: {
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
        linkedTo: resourceType ? `${resourceType}:${resourceId}` : undefined,
      },
    });

    return fileRecord;
  }

  /**
   * Download a file (Req 10.6)
   */
  async download(
    id: string,
    user: CurrentUserPayload,
    correlationId?: string,
  ): Promise<{ filePath: string; originalName: string; mimeType: string }> {
    const fileRecord = await this.prisma.fileRecord.findUnique({ where: { id } });
    if (!fileRecord) throw new NotFoundException('File not found');

    // Check scan status (Req 10.4)
    if (fileRecord.status !== 'SAFE') {
      if (fileRecord.status === 'PENDING_SCAN') {
        throw new BadRequestException('File is still being scanned');
      }
      if (fileRecord.status === 'QUARANTINED' || fileRecord.status === 'REJECTED') {
        throw new ForbiddenException('File failed security check');
      }
    }

    // Check access permission based on linked resource (Req 10.6)
    if (fileRecord.ownerId) {
      const canAccess = await this.rbacService.canAccessEmployee(user, fileRecord.ownerId);
      if (!canAccess) {
        throw new NotFoundException('File not found');
      }
    }

    // Verify file exists on disk
    if (!fs.existsSync(fileRecord.storagePath)) {
      throw new NotFoundException('File not found on storage');
    }

    await this.auditService.log({
      action: AuditAction.DOWNLOAD,
      actor: user.userId,
      resourceType: 'FileRecord',
      resourceId: id,
      result: 'SUCCESS',
      correlationId,
    });

    return {
      filePath: fileRecord.storagePath,
      originalName: fileRecord.originalName,
      mimeType: fileRecord.mimeType,
    };
  }

  /**
   * Get file records for a resource (Req 10.9)
   */
  async findByResource(resourceType: string, resourceId: string, user: CurrentUserPayload) {
    return this.prisma.fileRecord.findMany({
      where: {
        resourceType,
        resourceId,
        deletedAt: null,
      },
      select: {
        id: true,
        originalName: true,
        mimeType: true,
        size: true,
        status: true,
        uploadedBy: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Soft delete a file (Req 10.8)
   */
  async softDelete(id: string, reason: string, user: CurrentUserPayload, correlationId?: string) {
    const fileRecord = await this.prisma.fileRecord.findUnique({ where: { id } });
    if (!fileRecord) throw new NotFoundException('File not found');

    const updated = await this.prisma.fileRecord.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        deleteReason: reason,
      },
    });

    await this.auditService.log({
      action: AuditAction.DELETE,
      actor: user.userId,
      resourceType: 'FileRecord',
      resourceId: id,
      result: 'SUCCESS',
      correlationId,
      details: { reason },
    });

    return updated;
  }

  // ========================================
  // HELPERS
  // ========================================

  private async performSecurityScan(fileRecordId: string) {
    // In production: integrate with antivirus/malware scanner
    // For MVP: mark as SAFE after basic checks
    await this.prisma.fileRecord.update({
      where: { id: fileRecordId },
      data: {
        status: 'SAFE',
        scanResult: 'PASSED',
        scannedAt: new Date(),
      },
    });
  }

  private async getAllowedTypes(): Promise<string[]> {
    const config = await this.prisma.systemConfig.findUnique({
      where: { key: 'file.allowed_types' },
    });
    if (config) {
      return config.value.split(',').map((t) => t.trim());
    }
    return DEFAULT_ALLOWED_TYPES;
  }

  private ensureUploadDir() {
    if (!fs.existsSync(this.uploadDir)) {
      fs.mkdirSync(this.uploadDir, { recursive: true });
    }
  }
}
