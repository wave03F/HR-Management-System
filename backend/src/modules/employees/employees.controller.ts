import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
} from '@nestjs/swagger';
import { Request } from 'express';
import { EmployeesService } from './employees.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../rbac/guards/permissions.guard';
import { Permissions } from '../../common/decorators/permissions.decorator';
import {
  CurrentUser,
  CurrentUserPayload,
} from '../../common/decorators/current-user.decorator';
import { CreateEmployeeDto } from './dto/create-employee.dto';
import { UpdateEmployeeDto } from './dto/update-employee.dto';
import { SearchEmployeeDto } from './dto/search-employee.dto';
import { ChangeStatusDto } from './dto/change-status.dto';

@ApiTags('Employees')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('employees')
export class EmployeesController {
  constructor(private readonly employeesService: EmployeesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new employee' })
  @Permissions('employee:create')
  async create(
    @Body() dto: CreateEmployeeDto,
    @CurrentUser() user: CurrentUserPayload,
    @Req() req: Request,
  ) {
    return this.employeesService.create(dto, user, (req as any).correlationId);
  }

  @Get()
  @ApiOperation({ summary: 'Search employees with pagination' })
  @Permissions('employee:read')
  async search(
    @Query() dto: SearchEmployeeDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.employeesService.search(dto, user);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get employee by ID' })
  @ApiParam({ name: 'id', description: 'Employee ID' })
  @Permissions('employee:read')
  async findOne(
    @Param('id') id: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.employeesService.findOne(id, user);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update employee data' })
  @ApiParam({ name: 'id', description: 'Employee ID' })
  @Permissions('employee:update')
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateEmployeeDto,
    @CurrentUser() user: CurrentUserPayload,
    @Req() req: Request,
  ) {
    return this.employeesService.update(id, dto, user, (req as any).correlationId);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Change employee employment status' })
  @ApiParam({ name: 'id', description: 'Employee ID' })
  @Permissions('employee:update')
  async changeStatus(
    @Param('id') id: string,
    @Body() dto: ChangeStatusDto,
    @CurrentUser() user: CurrentUserPayload,
    @Req() req: Request,
  ) {
    return this.employeesService.changeStatus(id, dto, user, (req as any).correlationId);
  }

  @Get(':id/history')
  @ApiOperation({ summary: 'Get employee change history' })
  @ApiParam({ name: 'id', description: 'Employee ID' })
  @Permissions('employee:read')
  async getHistory(
    @Param('id') id: string,
    @Query('page') page: number = 1,
    @Query('limit') limit: number = 20,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.employeesService.getHistory(id, user, page, limit);
  }
}
