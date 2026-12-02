import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Create Permissions
  const permissions = [
    // Employee permissions
    { code: 'employee:read', name: 'Read Employee', resource: 'Employee', action: 'READ' },
    { code: 'employee:create', name: 'Create Employee', resource: 'Employee', action: 'CREATE' },
    { code: 'employee:update', name: 'Update Employee', resource: 'Employee', action: 'UPDATE' },
    { code: 'employee:delete', name: 'Delete Employee', resource: 'Employee', action: 'DELETE' },
    // Leave permissions
    { code: 'leave:read', name: 'Read Leave', resource: 'Leave', action: 'READ' },
    { code: 'leave:create', name: 'Create Leave Request', resource: 'Leave', action: 'CREATE' },
    { code: 'leave:approve', name: 'Approve Leave', resource: 'Leave', action: 'APPROVE' },
    { code: 'leave:manage', name: 'Manage Leave Types', resource: 'Leave', action: 'MANAGE' },
    // Attendance permissions
    { code: 'attendance:read', name: 'Read Attendance', resource: 'Attendance', action: 'READ' },
    { code: 'attendance:create', name: 'Create Attendance', resource: 'Attendance', action: 'CREATE' },
    { code: 'attendance:adjust', name: 'Request Adjustment', resource: 'Attendance', action: 'ADJUST' },
    { code: 'attendance:approve', name: 'Approve Adjustment', resource: 'Attendance', action: 'APPROVE' },
    { code: 'attendance:manage', name: 'Manage Attendance', resource: 'Attendance', action: 'MANAGE' },
    // File permissions
    { code: 'file:upload', name: 'Upload File', resource: 'File', action: 'UPLOAD' },
    { code: 'file:download', name: 'Download File', resource: 'File', action: 'DOWNLOAD' },
    { code: 'file:manage', name: 'Manage Files', resource: 'File', action: 'MANAGE' },
    // Dashboard/Report permissions
    { code: 'dashboard:read', name: 'View Dashboard', resource: 'Dashboard', action: 'READ' },
    { code: 'report:read', name: 'View Reports', resource: 'Report', action: 'READ' },
    { code: 'report:export', name: 'Export Reports', resource: 'Report', action: 'EXPORT' },
    // Audit permissions
    { code: 'audit:read', name: 'Read Audit Log', resource: 'Audit', action: 'READ' },
    // User/Role management
    { code: 'user:manage', name: 'Manage Users', resource: 'User', action: 'MANAGE' },
    { code: 'role:manage', name: 'Manage Roles', resource: 'Role', action: 'MANAGE' },
    // Payroll permissions (conditional)
    { code: 'payroll:read', name: 'Read Payroll', resource: 'Payroll', action: 'READ' },
    { code: 'payroll:manage', name: 'Manage Payroll', resource: 'Payroll', action: 'MANAGE' },
    { code: 'payroll:approve', name: 'Approve Payroll', resource: 'Payroll', action: 'APPROVE' },
  ];

  for (const perm of permissions) {
    await prisma.permission.upsert({
      where: { code: perm.code },
      update: {},
      create: perm,
    });
  }

  // Create Roles
  const employeeRole = await prisma.role.upsert({
    where: { name: 'EMPLOYEE' },
    update: {},
    create: { name: 'EMPLOYEE', description: 'Regular employee', isSystem: true },
  });

  const managerRole = await prisma.role.upsert({
    where: { name: 'MANAGER' },
    update: {},
    create: { name: 'MANAGER', description: 'Team manager/approver', isSystem: true },
  });

  const hrRole = await prisma.role.upsert({
    where: { name: 'HR' },
    update: {},
    create: { name: 'HR', description: 'HR staff', isSystem: true },
  });

  const auditorRole = await prisma.role.upsert({
    where: { name: 'AUDITOR' },
    update: {},
    create: { name: 'AUDITOR', description: 'Auditor (read-only audit)', isSystem: true },
  });

  const systemAdminRole = await prisma.role.upsert({
    where: { name: 'SYSTEM_ADMIN' },
    update: {},
    create: { name: 'SYSTEM_ADMIN', description: 'System administrator', isSystem: true },
  });

  const executiveRole = await prisma.role.upsert({
    where: { name: 'EXECUTIVE' },
    update: {},
    create: { name: 'EXECUTIVE', description: 'Executive/business owner', isSystem: true },
  });

  // Assign permissions to roles
  const allPerms = await prisma.permission.findMany();
  const permMap = Object.fromEntries(allPerms.map((p) => [p.code, p.id]));

  // Employee role permissions
  const employeePerms = ['employee:read', 'leave:read', 'leave:create', 'attendance:read', 'attendance:adjust', 'file:upload', 'file:download', 'dashboard:read'];
  for (const code of employeePerms) {
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: employeeRole.id, permissionId: permMap[code] } },
      update: {},
      create: { roleId: employeeRole.id, permissionId: permMap[code] },
    });
  }

  // Manager role permissions
  const managerPerms = [...employeePerms, 'leave:approve', 'attendance:approve', 'report:read'];
  for (const code of managerPerms) {
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: managerRole.id, permissionId: permMap[code] } },
      update: {},
      create: { roleId: managerRole.id, permissionId: permMap[code] },
    });
  }

  // HR role permissions
  const hrPerms = ['employee:read', 'employee:create', 'employee:update', 'leave:read', 'leave:create', 'leave:approve', 'leave:manage', 'attendance:read', 'attendance:create', 'attendance:approve', 'attendance:manage', 'file:upload', 'file:download', 'file:manage', 'dashboard:read', 'report:read', 'report:export'];
  for (const code of hrPerms) {
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: hrRole.id, permissionId: permMap[code] } },
      update: {},
      create: { roleId: hrRole.id, permissionId: permMap[code] },
    });
  }

  // Auditor role permissions
  const auditorPerms = ['audit:read', 'report:read', 'employee:read', 'leave:read', 'attendance:read'];
  for (const code of auditorPerms) {
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: auditorRole.id, permissionId: permMap[code] } },
      update: {},
      create: { roleId: auditorRole.id, permissionId: permMap[code] },
    });
  }

  // System Admin role permissions
  const adminPerms = ['user:manage', 'role:manage', 'dashboard:read'];
  for (const code of adminPerms) {
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: systemAdminRole.id, permissionId: permMap[code] } },
      update: {},
      create: { roleId: systemAdminRole.id, permissionId: permMap[code] },
    });
  }

  // Executive role permissions
  const execPerms = ['employee:read', 'leave:read', 'attendance:read', 'dashboard:read', 'report:read'];
  for (const code of execPerms) {
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: executiveRole.id, permissionId: permMap[code] } },
      update: {},
      create: { roleId: executiveRole.id, permissionId: permMap[code] },
    });
  }

  // Create Departments
  const hrDept = await prisma.department.upsert({
    where: { code: 'HR' },
    update: {},
    create: { code: 'HR', name: 'Human Resources' },
  });

  const itDept = await prisma.department.upsert({
    where: { code: 'IT' },
    update: {},
    create: { code: 'IT', name: 'Information Technology' },
  });

  const salesDept = await prisma.department.upsert({
    where: { code: 'SALES' },
    update: {},
    create: { code: 'SALES', name: 'Sales' },
  });

  // Create default Leave Types
  await prisma.leaveType.upsert({
    where: { code: 'ANNUAL' },
    update: {},
    create: {
      code: 'ANNUAL',
      name: 'Annual Leave',
      description: 'Annual vacation leave',
      maxDaysPerYear: 6,
      allowHalfDay: true,
    },
  });

  await prisma.leaveType.upsert({
    where: { code: 'SICK' },
    update: {},
    create: {
      code: 'SICK',
      name: 'Sick Leave',
      description: 'Sick leave with medical certificate required for 3+ days',
      maxDaysPerYear: 30,
      requiresDocument: true,
      minDaysForDoc: 3,
      allowHalfDay: false,
    },
  });

  await prisma.leaveType.upsert({
    where: { code: 'PERSONAL' },
    update: {},
    create: {
      code: 'PERSONAL',
      name: 'Personal Leave',
      description: 'Personal business leave',
      maxDaysPerYear: 3,
      allowHalfDay: true,
    },
  });

  await prisma.leaveType.upsert({
    where: { code: 'MATERNITY' },
    update: {},
    create: {
      code: 'MATERNITY',
      name: 'Maternity Leave',
      description: 'Maternity leave',
      maxDaysPerYear: 98,
      requiresDocument: true,
      allowHalfDay: false,
    },
  });

  // Create sample employees and users
  const hashedPassword = await bcrypt.hash('P@ssw0rd123', 12);

  // HR Admin Employee
  const hrEmployee = await prisma.employee.upsert({
    where: { employeeCode: 'EMP001' },
    update: {},
    create: {
      employeeCode: 'EMP001',
      firstName: 'Somchai',
      lastName: 'Jaidee',
      firstNameTh: 'สมชาย',
      lastNameTh: 'ใจดี',
      email: 'hr.admin@com7.com',
      hireDate: new Date('2020-01-15'),
      status: 'ACTIVE',
      positionTitle: 'HR Manager',
      departmentId: hrDept.id,
    },
  });

  const hrUser = await prisma.user.upsert({
    where: { email: 'hr.admin@com7.com' },
    update: {},
    create: {
      email: 'hr.admin@com7.com',
      password: hashedPassword,
      isActive: true,
      employeeId: hrEmployee.id,
    },
  });

  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: hrUser.id, roleId: hrRole.id } },
    update: {},
    create: { userId: hrUser.id, roleId: hrRole.id, dataScope: 'ORGANIZATION' },
  });

  // Manager Employee
  const mgrEmployee = await prisma.employee.upsert({
    where: { employeeCode: 'EMP002' },
    update: {},
    create: {
      employeeCode: 'EMP002',
      firstName: 'Prakit',
      lastName: 'Suksai',
      firstNameTh: 'ประกิต',
      lastNameTh: 'สุขใส',
      email: 'manager@com7.com',
      hireDate: new Date('2019-06-01'),
      status: 'ACTIVE',
      positionTitle: 'IT Manager',
      departmentId: itDept.id,
    },
  });

  const mgrUser = await prisma.user.upsert({
    where: { email: 'manager@com7.com' },
    update: {},
    create: {
      email: 'manager@com7.com',
      password: hashedPassword,
      isActive: true,
      employeeId: mgrEmployee.id,
    },
  });

  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: mgrUser.id, roleId: managerRole.id } },
    update: {},
    create: { userId: mgrUser.id, roleId: managerRole.id, dataScope: 'TEAM', departmentId: itDept.id },
  });

  // Regular Employee
  const empEmployee = await prisma.employee.upsert({
    where: { employeeCode: 'EMP003' },
    update: {},
    create: {
      employeeCode: 'EMP003',
      firstName: 'Siriporn',
      lastName: 'Rakdee',
      firstNameTh: 'ศิริพร',
      lastNameTh: 'รักดี',
      email: 'employee@com7.com',
      hireDate: new Date('2022-03-01'),
      status: 'ACTIVE',
      positionTitle: 'Software Developer',
      departmentId: itDept.id,
      managerId: mgrEmployee.id,
    },
  });

  const empUser = await prisma.user.upsert({
    where: { email: 'employee@com7.com' },
    update: {},
    create: {
      email: 'employee@com7.com',
      password: hashedPassword,
      isActive: true,
      employeeId: empEmployee.id,
    },
  });

  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: empUser.id, roleId: employeeRole.id } },
    update: {},
    create: { userId: empUser.id, roleId: employeeRole.id, dataScope: 'SELF' },
  });

  // System Admin (no employee record - technical user)
  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@com7.com' },
    update: {},
    create: {
      email: 'admin@com7.com',
      password: hashedPassword,
      isActive: true,
    },
  });

  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: adminUser.id, roleId: systemAdminRole.id } },
    update: {},
    create: { userId: adminUser.id, roleId: systemAdminRole.id, dataScope: 'ORGANIZATION' },
  });

  // Create System Config
  const configs = [
    { key: 'payroll.enabled', value: 'false', type: 'BOOLEAN', category: 'PAYROLL' },
    { key: 'org.timezone', value: 'Asia/Bangkok', type: 'STRING', category: 'GENERAL' },
    { key: 'org.name', value: 'COM7 Public Company Limited', type: 'STRING', category: 'GENERAL' },
    { key: 'attendance.grace_period_minutes', value: '15', type: 'NUMBER', category: 'ATTENDANCE' },
    { key: 'attendance.work_start', value: '09:00', type: 'STRING', category: 'ATTENDANCE' },
    { key: 'attendance.work_end', value: '18:00', type: 'STRING', category: 'ATTENDANCE' },
    { key: 'file.max_size_bytes', value: '10485760', type: 'NUMBER', category: 'FILE' },
    { key: 'file.allowed_types', value: 'application/pdf,image/jpeg,image/png,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document', type: 'STRING', category: 'FILE' },
  ];

  for (const config of configs) {
    await prisma.systemConfig.upsert({
      where: { key: config.key },
      update: {},
      create: config,
    });
  }

  // Create default Approval Route for Leave
  await prisma.approvalRoute.upsert({
    where: { id: 'default-leave-approval' },
    update: {},
    create: {
      id: 'default-leave-approval',
      name: 'Default Leave Approval',
      resourceType: 'LEAVE_REQUEST',
      levels: [
        { level: 1, type: 'DIRECT_MANAGER' },
      ],
    },
  });

  // Create default Approval Route for Attendance Adjustment
  await prisma.approvalRoute.upsert({
    where: { id: 'default-attendance-adjustment-approval' },
    update: {},
    create: {
      id: 'default-attendance-adjustment-approval',
      name: 'Default Attendance Adjustment Approval',
      resourceType: 'ATTENDANCE_ADJUSTMENT',
      levels: [
        { level: 1, type: 'DIRECT_MANAGER' },
      ],
    },
  });

  console.log('Seed completed successfully!');
  console.log('');
  console.log('Test Accounts:');
  console.log('  HR Admin:     hr.admin@com7.com / P@ssw0rd123');
  console.log('  Manager:      manager@com7.com / P@ssw0rd123');
  console.log('  Employee:     employee@com7.com / P@ssw0rd123');
  console.log('  System Admin: admin@com7.com / P@ssw0rd123');
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
