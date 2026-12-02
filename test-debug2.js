const http = require("http");
const BASE = "http://localhost:3000";
let TOKEN = "";

function request(method, path, body) {
  return new Promise((resolve) => {
    const url = new URL(path, BASE);
    const options = {
      hostname: url.hostname, port: url.port,
      path: url.pathname + url.search, method,
      headers: { "Content-Type": "application/json", ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}) },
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
  let r = await request("POST", "/auth/login", { email: "hr.admin@com7.com", password: "P@ssw0rd123" });
  TOKEN = JSON.parse(r.body).accessToken;

  // Decode JWT to see employeeId
  const payload = JSON.parse(Buffer.from(TOKEN.split(".")[1], "base64").toString());
  console.log("JWT payload:", JSON.stringify(payload, null, 2));

  // Check /users/me to see employeeId
  r = await request("GET", "/users/me");
  console.log("\n/users/me:", r.body.substring(0, 300));

  // Specifically test the 3 failing endpoints with detailed output
  r = await request("GET", "/employees?limit=1");
  const emp = JSON.parse(r.body).data[0];
  console.log("\nEmployee to test:", emp.id, emp.employeeCode);

  // history - use employeeId from /users/me instead
  const me = JSON.parse((await request("GET", "/users/me")).body);
  console.log("\nMy employeeId:", me.employeeId);

  console.log("\n--- Testing /employees/" + emp.id + "/history ---");
  r = await request("GET", `/employees/${emp.id}/history?page=1&limit=5`);
  console.log("Status:", r.status, "Body:", r.body.substring(0, 400));

  console.log("\n--- Testing /leave/requests/pending ---");
  r = await request("GET", `/leave/requests/pending?page=1&limit=5`);
  console.log("Status:", r.status, "Body:", r.body.substring(0, 400));

  console.log("\n--- Testing /attendance/records/my ---");
  r = await request("GET", `/attendance/records/my?page=1&limit=5`);
  console.log("Status:", r.status, "Body:", r.body.substring(0, 400));
}
run();
