import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Query,
  Body,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  Res,
  Req,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiConsumes, ApiBody } from '@nestjs/swagger';
import { Response, Request } from 'express';
import { FilesService } from './files.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../rbac/guards/permissions.guard';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { CurrentUser, CurrentUserPayload } from '../../common/decorators/current-user.decorator';

@ApiTags('Files')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('files')
export class FilesController {
  constructor(private readonly filesService: FilesService) {}

  @Post('upload')
  @ApiOperation({ summary: 'Upload a file' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
        resourceType: { type: 'string' },
        resourceId: { type: 'string' },
      },
    },
  })
  @Permissions('file:upload')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10485760 } }))
  async upload(
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: CurrentUserPayload,
    @Body('resourceType') resourceType?: string,
    @Body('resourceId') resourceId?: string,
    @Req() req?: Request,
  ) {
    if (!file) {
      throw new Error('No file uploaded');
    }
    return this.filesService.upload(
      file,
      user,
      resourceType,
      resourceId,
      (req as any)?.correlationId,
    );
  }

  @Get(':id/download')
  @ApiOperation({ summary: 'Download a file' })
  @Permissions('file:download')
  async download(
    @Param('id') id: string,
    @CurrentUser() user: CurrentUserPayload,
    @Res() res: Response,
    @Req() req: Request,
  ) {
    const { filePath, originalName, mimeType } = await this.filesService.download(
      id,
      user,
      (req as any).correlationId,
    );
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(originalName)}"`);
    res.sendFile(filePath, { root: '.' });
  }

  @Get('resource/:resourceType/:resourceId')
  @ApiOperation({ summary: 'Get files for a resource' })
  @Permissions('file:download')
  async findByResource(
    @Param('resourceType') resourceType: string,
    @Param('resourceId') resourceId: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.filesService.findByResource(resourceType, resourceId, user);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Soft delete a file' })
  @Permissions('file:manage')
  async delete(
    @Param('id') id: string,
    @Body('reason') reason: string,
    @CurrentUser() user: CurrentUserPayload,
    @Req() req: Request,
  ) {
    return this.filesService.softDelete(id, reason || 'Deleted by user', user, (req as any).correlationId);
  }
}
