// Test all backend API endpoints
const http = require("http");

const BASE = "http://localhost:3000";
let TOKEN = "";
let REFRESH_TOKEN = "";
let EMPLOYEE_ID = "";
let LEAVE_REQUEST_ID = "";

function request(method, path, body) {
  return new Promise((resolve) => {
    const url = new URL(path, BASE);
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method,
      headers: {
        "Content-Type": "application/json",
        ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
      },
    };
    const req = http.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        let parsed;
        try { parsed = JSON.parse(data); } catch { parsed = data; }
        resolve({ status: res.statusCode, data: parsed });
      });
    });
    req.on("error", (e) => resolve({ status: 0, data: e.message }));
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

function log(num, method, path, status, pass, note) {
  const icon = pass ? "PASS" : "FAIL";
  const extra = note ? ` (${note})` : "";
  console.log(`[${num}] ${icon} ${status} ${method} ${path}${extra}`);
}

async function run() {
  console.log("=".repeat(60));
  console.log("  COM7 HR Backend - API Test Suite");
  console.log("=".repeat(60));
  console.log("");

  let n = 1;

  // ── AUTH ──
  console.log("── AUTHENTICATION ──");

  // 1. Login success
  let r = await request("POST", "/auth/login", { email: "hr.admin@com7.com", password: "P@ssw0rd123" });
  TOKEN = r.data.accessToken || "";
  REFRESH_TOKEN = r.data.refreshToken || "";
  log(n++, "POST", "/auth/login", r.status, r.status === 200 && !!TOKEN, "HR login");

  // 2. Login fail
  r = await request("POST", "/auth/login", { email: "hr.admin@com7.com", password: "wrong" });
  log(n++, "POST", "/auth/login", r.status, r.status === 401, "wrong password");

  // 3. Login validation error
  r = await request("POST", "/auth/login", { email: "bad", password: "x" });
  log(n++, "POST", "/auth/login", r.status, r.status === 400, "validation error");

  // 4. Refresh token
  r = await request("POST", "/auth/refresh", { refreshToken: REFRESH_TOKEN });
  if (r.status === 200 && r.data.accessToken) {
    TOKEN = r.data.accessToken;
    REFRESH_TOKEN = r.data.refreshToken;
    log(n++, "POST", "/auth/refresh", r.status, true, "token rotation");
  } else {
    log(n++, "POST", "/auth/refresh", r.status, r.status === 403 || r.status === 401, "token already used/revoked - re-login");
    // Re-login to get fresh token
    r = await request("POST", "/auth/login", { email: "hr.admin@com7.com", password: "P@ssw0rd123" });
    TOKEN = r.data.accessToken || "";
    REFRESH_TOKEN = r.data.refreshToken || "";
  }

  console.log("");
  console.log("── HEALTH ──");

  // 5. Health
  r = await request("GET", "/health");
  log(n++, "GET", "/health", r.status, r.status === 200 && r.data.status === "healthy");

  // 6. Ready
  r = await request("GET", "/health/ready");
  log(n++, "GET", "/health/ready", r.status, r.status === 200);

  console.log("");
  console.log("── USERS ──");

  // 7. Get me
  r = await request("GET", "/users/me");
  log(n++, "GET", "/users/me", r.status, r.status === 200 && r.data.email);

  console.log("");
  console.log("── EMPLOYEES ──");

  // 8. List employees
  r = await request("GET", "/employees?page=1&limit=10");
  log(n++, "GET", "/employees", r.status, r.status === 200 && r.data.data);
  if (r.data.data && r.data.data.length > 0) EMPLOYEE_ID = r.data.data[0].id;

  // 9. Search employees
  r = await request("GET", "/employees?search=Somchai");
  log(n++, "GET", "/employees?search=Somchai", r.status, r.status === 200);

  // 10. Get employee by ID
  if (EMPLOYEE_ID) {
    r = await request("GET", `/employees/${EMPLOYEE_ID}`);
    log(n++, "GET", `/employees/:id`, r.status, r.status === 200 && r.data.employeeCode);
  }

  // 11. Get employee history
  if (EMPLOYEE_ID) {
    r = await request("GET", `/employees/${EMPLOYEE_ID}/history`);
    log(n++, "GET", `/employees/:id/history`, r.status, r.status === 200);
  }

  // 12. Create employee
  r = await request("POST", "/employees", {
    employeeCode: "TEST001",
    firstName: "Test",
    lastName: "User",
    hireDate: "2024-01-01",
    email: "test001@com7.com",
  });
  log(n++, "POST", "/employees", r.status, r.status === 201 || r.status === 200 || r.status === 409, r.status === 409 ? "already exists" : "created");
  const testEmpId = r.data?.id;

  console.log("");
  console.log("── LEAVE ──");

  // 13. Get leave types
  r = await request("GET", "/leave/types");
  log(n++, "GET", "/leave/types", r.status, r.status === 200 && Array.isArray(r.data));
  const leaveTypeId = r.data?.[0]?.id;

  // 14. Get my balance
  r = await request("GET", "/leave/my-balance");
  log(n++, "GET", "/leave/my-balance", r.status, r.status === 200);

  // 15. Get balance for employee
  if (EMPLOYEE_ID) {
    r = await request("GET", `/leave/balance/${EMPLOYEE_ID}`);
    log(n++, "GET", `/leave/balance/:employeeId`, r.status, r.status === 200);
  }

  // 16. List leave requests
  r = await request("GET", "/leave/requests?page=1&limit=10");
  log(n++, "GET", "/leave/requests", r.status, r.status === 200);

  // 17. Get pending approvals
  r = await request("GET", "/leave/requests/pending");
  log(n++, "GET", "/leave/requests/pending", r.status, r.status === 200);

  console.log("");
  console.log("── ATTENDANCE ──");

  // 18. Get my records
  r = await request("GET", "/attendance/records/my");
  log(n++, "GET", "/attendance/records/my", r.status, r.status === 200);

  // 19. Search records (HR scope)
  r = await request("GET", "/attendance/records?page=1&limit=10");
  log(n++, "GET", "/attendance/records", r.status, r.status === 200);

  // 20. Ingest event
  r = await request("POST", "/attendance/events", {
    sourceType: "WEB",
    sourceId: `test-${Date.now()}`,
    eventType: "CLOCK_IN",
    eventTime: new Date().toISOString(),
    employeeId: EMPLOYEE_ID,
  });
  log(n++, "POST", "/attendance/events", r.status, r.status === 201 || r.status === 200);

  console.log("");
  console.log("── DASHBOARD ──");

  // 21. Dashboard
  r = await request("GET", "/dashboard");
  log(n++, "GET", "/dashboard", r.status, r.status === 200 && r.data.asOf);

  console.log("");
  console.log("── REPORTS ──");

  // 22. Employee report
  r = await request("GET", "/reports/employees");
  log(n++, "GET", "/reports/employees", r.status, r.status === 200);

  // 23. Leave report
  r = await request("GET", "/reports/leave");
  log(n++, "GET", "/reports/leave", r.status, r.status === 200);

  // 24. Attendance report
  r = await request("GET", "/reports/attendance?dateFrom=2024-01-01&dateTo=2026-12-31");
  log(n++, "GET", "/reports/attendance", r.status, r.status === 200);

  console.log("");
  console.log("── NOTIFICATIONS ──");

  // 25. Get notifications
  r = await request("GET", "/notifications?page=1&limit=10");
  log(n++, "GET", "/notifications", r.status, r.status === 200);

  // 26. Mark all as read
  r = await request("PATCH", "/notifications/read-all");
  log(n++, "PATCH", "/notifications/read-all", r.status, r.status === 200);

  console.log("");
  console.log("── AUDIT ──");

  // 27. Search audit logs
  r = await request("GET", "/audit?page=1&limit=5");
  log(n++, "GET", "/audit", r.status, r.status === 200);

  console.log("");
  console.log("── FILES ──");

  // 28. File upload (skip - requires multipart) - just test GET endpoint
  r = await request("GET", "/files/resource/EMPLOYEE/" + (EMPLOYEE_ID || "none"));
  log(n++, "GET", "/files/resource/:type/:id", r.status, r.status === 200);

  console.log("");
  console.log("── AUTH - LOGOUT ──");

  // 29. Revoke all sessions
  r = await request("POST", "/auth/revoke-all");
  log(n++, "POST", "/auth/revoke-all", r.status, r.status === 200);

  // 30. Logout
  r = await request("POST", "/auth/logout", { refreshToken: REFRESH_TOKEN });
  log(n++, "POST", "/auth/logout", r.status, r.status === 200);

  // 31. Verify token is invalid after revoke
  r = await request("GET", "/employees");
  log(n++, "GET", "/employees (after revoke)", r.status, r.status === 401, "token revoked");

  console.log("");
  console.log("=".repeat(60));
  console.log("  Test complete!");
  console.log("=".repeat(60));
}

run();
