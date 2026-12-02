// Simplified seed script - runs with plain node (no ts-node needed)
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Create Permissions
  const permissions = [
    { code: 'employee:read', name: 'Read Employee', resource: 'Employee', action: 'READ' },
    { code: 'employee:create', name: 'Create Employee', resource: 'Employee', action: 'CREATE' },
    { code: 'employee:update', name: 'Update Employee', resource: 'Employee', action: 'UPDATE' },
    { code: 'employee:delete', name: 'Delete Employee', resource: 'Employee', action: 'DELETE' },
    { code: 'leave:read', name: 'Read Leave', resource: 'Leave', action: 'READ' },
    { code: 'leave:create', name: 'Create Leave Request', resource: 'Leave', action: 'CREATE' },
    { code: 'leave:approve', name: 'Approve Leave', resource: 'Leave', action: 'APPROVE' },
    { code: 'leave:manage', name: 'Manage Leave Types', resource: 'Leave', action: 'MANAGE' },
    { code: 'attendance:read', name: 'Read Attendance', resource: 'Attendance', action: 'READ' },
    { code: 'attendance:create', name: 'Create Attendance', resource: 'Attendance', action: 'CREATE' },
    { code: 'attendance:adjust', name: 'Request Adjustment', resource: 'Attendance', action: 'ADJUST' },
    { code: 'attendance:approve', name: 'Approve Adjustment', resource: 'Attendance', action: 'APPROVE' },
    { code: 'attendance:manage', name: 'Manage Attendance', resource: 'Attendance', action: 'MANAGE' },
    { code: 'file:upload', name: 'Upload File', resource: 'File', action: 'UPLOAD' },
    { code: 'file:download', name: 'Download File', resource: 'File', action: 'DOWNLOAD' },
    { code: 'file:manage', name: 'Manage Files', resource: 'File', action: 'MANAGE' },
    { code: 'dashboard:read', name: 'View Dashboard', resource: 'Dashboard', action: 'READ' },
    { code: 'report:read', name: 'View Reports', resource: 'Report', action: 'READ' },
    { code: 'report:export', name: 'Export Reports', resource: 'Report', action: 'EXPORT' },
    { code: 'audit:read', name: 'Read Audit Log', resource: 'Audit', action: 'READ' },
    { code: 'user:manage', name: 'Manage Users', resource: 'User', action: 'MANAGE' },
    { code: 'role:manage', name: 'Manage Roles', resource: 'Role', action: 'MANAGE' },
    { code: 'payroll:read', name: 'Read Payroll', resource: 'Payroll', action: 'READ' },
    { code: 'payroll:manage', name: 'Manage Payroll', resource: 'Payroll', action: 'MANAGE' },
    { code: 'payroll:approve', name: 'Approve Payroll', resource: 'Payroll', action: 'APPROVE' },
  ];

  for (const perm of permissions) {
    await prisma.permission.upsert({ where: { code: perm.code }, update: {}, create: perm });
  }
  console.log('Permissions created');

  // Create Roles
  const employeeRole = await prisma.role.upsert({ where: { name: 'EMPLOYEE' }, update: {}, create: { name: 'EMPLOYEE', description: 'Regular employee', isSystem: true } });
  const managerRole = await prisma.role.upsert({ where: { name: 'MANAGER' }, update: {}, create: { name: 'MANAGER', description: 'Team manager', isSystem: true } });
  const hrRole = await prisma.role.upsert({ where: { name: 'HR' }, update: {}, create: { name: 'HR', description: 'HR staff', isSystem: true } });
  const auditorRole = await prisma.role.upsert({ where: { name: 'AUDITOR' }, update: {}, create: { name: 'AUDITOR', description: 'Auditor', isSystem: true } });
  const systemAdminRole = await prisma.role.upsert({ where: { name: 'SYSTEM_ADMIN' }, update: {}, create: { name: 'SYSTEM_ADMIN', description: 'System admin', isSystem: true } });
  const executiveRole = await prisma.role.upsert({ where: { name: 'EXECUTIVE' }, update: {}, create: { name: 'EXECUTIVE', description: 'Executive', isSystem: true } });
  console.log('Roles created');

  // Assign permissions
  const allPerms = await prisma.permission.findMany();
  const permMap = Object.fromEntries(allPerms.map(p => [p.code, p.id]));

  const rolePermsMap = {
    [employeeRole.id]: ['employee:read', 'leave:read', 'leave:create', 'attendance:read', 'attendance:adjust', 'file:upload', 'file:download', 'dashboard:read'],
    [managerRole.id]: ['employee:read', 'leave:read', 'leave:create', 'leave:approve', 'attendance:read', 'attendance:adjust', 'attendance:approve', 'file:upload', 'file:download', 'dashboard:read', 'report:read'],
    [hrRole.id]: ['employee:read', 'employee:create', 'employee:update', 'leave:read', 'leave:create', 'leave:approve', 'leave:manage', 'attendance:read', 'attendance:create', 'attendance:approve', 'attendance:manage', 'file:upload', 'file:download', 'file:manage', 'dashboard:read', 'report:read', 'report:export'],
    [auditorRole.id]: ['audit:read', 'report:read', 'employee:read', 'leave:read', 'attendance:read'],
    [systemAdminRole.id]: ['user:manage', 'role:manage', 'dashboard:read'],
    [executiveRole.id]: ['employee:read', 'leave:read', 'attendance:read', 'dashboard:read', 'report:read'],
  };

  for (const [roleId, codes] of Object.entries(rolePermsMap)) {
    for (const code of codes) {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId, permissionId: permMap[code] } },
        update: {},
        create: { roleId, permissionId: permMap[code] },
      });
    }
  }
  console.log('Role permissions assigned');

  // Departments
  const hrDept = await prisma.department.upsert({ where: { code: 'HR' }, update: {}, create: { code: 'HR', name: 'Human Resources' } });
  const itDept = await prisma.department.upsert({ where: { code: 'IT' }, update: {}, create: { code: 'IT', name: 'Information Technology' } });
  await prisma.department.upsert({ where: { code: 'SALES' }, update: {}, create: { code: 'SALES', name: 'Sales' } });
  console.log('Departments created');

  // Leave Types
  await prisma.leaveType.upsert({ where: { code: 'ANNUAL' }, update: {}, create: { code: 'ANNUAL', name: 'Annual Leave', maxDaysPerYear: 6, allowHalfDay: true } });
  await prisma.leaveType.upsert({ where: { code: 'SICK' }, update: {}, create: { code: 'SICK', name: 'Sick Leave', maxDaysPerYear: 30, requiresDocument: true, minDaysForDoc: 3, allowHalfDay: false } });
  await prisma.leaveType.upsert({ where: { code: 'PERSONAL' }, update: {}, create: { code: 'PERSONAL', name: 'Personal Leave', maxDaysPerYear: 3, allowHalfDay: true } });
  console.log('Leave types created');

  // Hash password
  console.log('Hashing password...');
  const hashedPassword = await bcrypt.hash('P@ssw0rd123', 4);
  console.log('Password hashed');

  // Employees + Users
  const hrEmp = await prisma.employee.upsert({ where: { employeeCode: 'EMP001' }, update: {}, create: { employeeCode: 'EMP001', firstName: 'Somchai', lastName: 'Jaidee', email: 'hr.admin@com7.com', hireDate: new Date('2020-01-15'), status: 'ACTIVE', positionTitle: 'HR Manager', departmentId: hrDept.id } });
  const mgrEmp = await prisma.employee.upsert({ where: { employeeCode: 'EMP002' }, update: {}, create: { employeeCode: 'EMP002', firstName: 'Prakit', lastName: 'Suksai', email: 'manager@com7.com', hireDate: new Date('2019-06-01'), status: 'ACTIVE', positionTitle: 'IT Manager', departmentId: itDept.id } });
  const regEmp = await prisma.employee.upsert({ where: { employeeCode: 'EMP003' }, update: {}, create: { employeeCode: 'EMP003', firstName: 'Siriporn', lastName: 'Rakdee', email: 'employee@com7.com', hireDate: new Date('2022-03-01'), status: 'ACTIVE', positionTitle: 'Developer', departmentId: itDept.id, managerId: mgrEmp.id } });
  console.log('Employees created');

  const hrUser = await prisma.user.upsert({ where: { email: 'hr.admin@com7.com' }, update: {}, create: { email: 'hr.admin@com7.com', password: hashedPassword, isActive: true, employeeId: hrEmp.id } });
  const mgrUser = await prisma.user.upsert({ where: { email: 'manager@com7.com' }, update: {}, create: { email: 'manager@com7.com', password: hashedPassword, isActive: true, employeeId: mgrEmp.id } });
  const regUser = await prisma.user.upsert({ where: { email: 'employee@com7.com' }, update: {}, create: { email: 'employee@com7.com', password: hashedPassword, isActive: true, employeeId: regEmp.id } });
  const adminUser = await prisma.user.upsert({ where: { email: 'admin@com7.com' }, update: {}, create: { email: 'admin@com7.com', password: hashedPassword, isActive: true } });
  console.log('Users created');

  // Assign user roles
  await prisma.userRole.upsert({ where: { userId_roleId: { userId: hrUser.id, roleId: hrRole.id } }, update: {}, create: { userId: hrUser.id, roleId: hrRole.id, dataScope: 'ORGANIZATION' } });
  await prisma.userRole.upsert({ where: { userId_roleId: { userId: mgrUser.id, roleId: managerRole.id } }, update: {}, create: { userId: mgrUser.id, roleId: managerRole.id, dataScope: 'TEAM', departmentId: itDept.id } });
  await prisma.userRole.upsert({ where: { userId_roleId: { userId: regUser.id, roleId: employeeRole.id } }, update: {}, create: { userId: regUser.id, roleId: employeeRole.id, dataScope: 'SELF' } });
  await prisma.userRole.upsert({ where: { userId_roleId: { userId: adminUser.id, roleId: systemAdminRole.id } }, update: {}, create: { userId: adminUser.id, roleId: systemAdminRole.id, dataScope: 'ORGANIZATION' } });
  console.log('User roles assigned');

  // System configs
  const configs = [
    { key: 'payroll.enabled', value: 'false', type: 'BOOLEAN', category: 'PAYROLL' },
    { key: 'org.timezone', value: 'Asia/Bangkok', type: 'STRING', category: 'GENERAL' },
    { key: 'org.name', value: 'COM7 Public Company Limited', type: 'STRING', category: 'GENERAL' },
    { key: 'attendance.grace_period_minutes', value: '15', type: 'NUMBER', category: 'ATTENDANCE' },
    { key: 'file.max_size_bytes', value: '10485760', type: 'NUMBER', category: 'FILE' },
    { key: 'file.allowed_types', value: 'application/pdf,image/jpeg,image/png,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document', type: 'STRING', category: 'FILE' },
  ];
  for (const c of configs) {
    await prisma.systemConfig.upsert({ where: { key: c.key }, update: {}, create: c });
  }
  console.log('System configs created');

  console.log('\n=== Seed completed! ===');
  console.log('Test Accounts (password: P@ssw0rd123):');
  console.log('  HR Admin:     hr.admin@com7.com');
  console.log('  Manager:      manager@com7.com');
  console.log('  Employee:     employee@com7.com');
  console.log('  System Admin: admin@com7.com');
}

main()
  .then(async () => { await prisma.$disconnect(); })
  .catch(async (e) => { console.error(e); await prisma.$disconnect(); process.exit(1); });
