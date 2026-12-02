const http = require("http");

const BASE = "http://localhost:3000";
let TOKEN = "";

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
      res.on("end", () => resolve({ status: res.statusCode, body: data }));
    });
    req.on("error", (e) => resolve({ status: 0, body: e.message }));
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function run() {
  // Login
  let r = await request("POST", "/auth/login", { email: "hr.admin@com7.com", password: "P@ssw0rd123" });
  const login = JSON.parse(r.body);
  TOKEN = login.accessToken;
  console.log("TOKEN OK");

  // Get employees to get an ID
  r = await request("GET", "/employees?limit=1");
  const emps = JSON.parse(r.body);
  const empId = emps.data[0].id;
  console.log("EMP ID:", empId);

  // Test failing endpoints
  console.log("\n--- /employees/:id/history ---");
  r = await request("GET", `/employees/${empId}/history`);
  console.log("Status:", r.status);
  console.log("Body:", r.body.substring(0, 500));

  console.log("\n--- /leave/requests/pending ---");
  r = await request("GET", "/leave/requests/pending");
  console.log("Status:", r.status);
  console.log("Body:", r.body.substring(0, 500));

  console.log("\n--- /attendance/records/my ---");
  r = await request("GET", "/attendance/records/my");
  console.log("Status:", r.status);
  console.log("Body:", r.body.substring(0, 500));
}

run();
