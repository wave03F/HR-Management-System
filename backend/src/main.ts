import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { CorrelationIdInterceptor } from './common/interceptors/correlation-id.interceptor';
import { GlobalExceptionFilter } from './common/filters/http-exception.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  // Security
  app.use(helmet());
  app.enableCors({
    origin: configService.get<string>('CORS_ORIGIN', '*'),
    credentials: true,
  });

  // Global interceptors & filters
  app.useGlobalInterceptors(new CorrelationIdInterceptor());
  app.useGlobalFilters(new GlobalExceptionFilter());

  // Validation
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // Swagger
  const swaggerConfig = new DocumentBuilder()
    .setTitle('COM7 HR Management System')
    .setDescription(
      `## ระบบบริหารจัดการทรัพยากรบุคคล COM7

ระบบจัดการข้อมูลพนักงาน การลา การเข้างาน และเอกสาร สำหรับ COM7

### Authentication
ใช้ JWT Bearer Token - Login ผ่าน \`POST /auth/login\` เพื่อรับ token

### Roles
| Role | Description |
|------|-------------|
| EMPLOYEE | พนักงานทั่วไป |
| MANAGER | หัวหน้าทีม/ผู้อนุมัติ |
| HR | ฝ่ายทรัพยากรบุคคล |
| SYSTEM_ADMIN | ผู้ดูแลระบบ |
| AUDITOR | ผู้ตรวจสอบ |
| EXECUTIVE | ผู้บริหาร |

### Test Accounts
| Email | Password | Role |
|-------|----------|------|
| hr.admin@com7.com | P@ssw0rd123 | HR |
| manager@com7.com | P@ssw0rd123 | MANAGER |
| employee@com7.com | P@ssw0rd123 | EMPLOYEE |
| admin@com7.com | P@ssw0rd123 | SYSTEM_ADMIN |
`,
    )
    .setVersion('1.0.0')
    .setContact('COM7 Development Team', '', 'dev@com7.com')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'ใส่ JWT access token ที่ได้จาก /auth/login',
      },
      'access-token',
    )
    .addTag('Authentication', 'Login, Logout, Refresh Token, Session Management')
    .addTag('Users', 'ข้อมูลผู้ใช้งานระบบ')
    .addTag('Employees', 'จัดการข้อมูลพนักงาน (CRUD, ประวัติ, สถานะ)')
    .addTag('Leave', 'ระบบการลา (ประเภทลา, โควต้า, คำขอลา, อนุมัติ)')
    .addTag('Attendance', 'ระบบเข้า-ออกงาน (บันทึกเวลา, แก้ไข, ปิดงวด)')
    .addTag('Files', 'อัพโหลดและจัดการเอกสาร')
    .addTag('Dashboard', 'แดชบอร์ดตาม Role')
    .addTag('Reports', 'รายงาน (พนักงาน, การลา, การเข้างาน)')
    .addTag('Audit', 'บันทึกการเปลี่ยนแปลง (Audit Trail)')
    .addTag('Notifications', 'การแจ้งเตือนในระบบ')
    .addTag('Health', 'ตรวจสอบสถานะระบบ')
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, document, {
    customSiteTitle: 'COM7 HR API Documentation',
    customCss: `
      .swagger-ui .topbar { display: none }
      .swagger-ui .info .title { font-size: 2em }
      .swagger-ui .info .description p { font-size: 14px; line-height: 1.6 }
      .swagger-ui .info .description table { margin: 10px 0; font-size: 13px }
      .swagger-ui .info .description table th { background: #f0f0f0; padding: 6px 12px }
      .swagger-ui .info .description table td { padding: 6px 12px }
    `,
    swaggerOptions: {
      persistAuthorization: true,
      docExpansion: 'none',
      filter: true,
      tagsSorter: 'alpha',
    },
  });

  const port = configService.get<number>('PORT', 3000);
  await app.listen(port);
  console.log(`Application running on port ${port}`);
  console.log(`Swagger documentation at http://localhost:${port}/docs`);
}
bootstrap();
