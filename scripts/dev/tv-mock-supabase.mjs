/**
 * Local stand-in for Supabase, for trying the TV admin without touching the
 * real database. It reads the public menu once (GET only), then keeps every
 * change in memory and forgets it when stopped.
 *
 *   node scripts/dev/tv-mock-supabase.mjs
 *
 * Build and start Next with NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54399 and
 * NEXT_PUBLIC_SUPABASE_ANON_KEY=local-mock set in the shell. Those values are
 * compiled into the build, so build again before using the real database.
 */
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";

const PORT = Number(process.env.TV_MOCK_PORT ?? 54399);
const PASSWORD = "local-only";
const TABLES = ["categories", "menu_items", "opening_hours", "site_settings"];
const user = (id, email, role) => ({
  id,
  aud: "authenticated",
  role: "authenticated",
  email,
  app_metadata: role ? { role } : {},
  user_metadata: {},
  created_at: "2026-01-01T00:00:00Z",
});
const USERS = [
  user("00000000-0000-4000-8000-000000000001", "admin@mock.test", "halfway_admin"),
  user("00000000-0000-4000-8000-000000000002", "staff@mock.test", null),
];

function readEnv(name) {
  const line = readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .find((entry) => entry.startsWith(`${name}=`));
  return line?.slice(name.length + 1).trim().replace(/^["']|["']$/g, "");
}

async function loadSnapshot() {
  const url = readEnv("NEXT_PUBLIC_SUPABASE_URL");
  const key = readEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  const tables = await Promise.all(
    TABLES.map(async (table) => {
      const response = await fetch(`${url}/rest/v1/${table}?select=*`, {
        method: "GET",
        headers: { apikey: key, Authorization: `Bearer ${key}` },
      });
      if (!response.ok) throw new Error(`Could not read ${table}: HTTP ${response.status}`);
      return [table, await response.json()];
    }),
  );
  return Object.fromEntries(tables);
}

/** Tables the admin may change here, all in memory. */
const WRITABLE = ["site_settings", "menu_items"];
const db = await loadSnapshot();
const sessions = new Map();
const writes = [];
let failWrites = false;

function createSession(account) {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const expiresAt = Math.floor(Date.now() / 1000) + 86_400;
  const token = [
    encode({ alg: "HS256", typ: "JWT" }),
    encode({ sub: account.id, exp: expiresAt, jti: randomUUID() }),
    "mock",
  ].join(".");
  sessions.set(token, account);
  return {
    access_token: token,
    refresh_token: account.id,
    token_type: "bearer",
    expires_in: 86_400,
    expires_at: expiresAt,
    user: account,
  };
}

function queryRows(table, params) {
  let rows = [...(db[table] ?? [])];
  for (const [column, filter] of params) {
    if (["select", "order", "limit", "offset", "on_conflict", "columns"].includes(column)) continue;
    const [, operator, operand] = filter.match(/^(\w+)\.(.*)$/) ?? [];
    if (operator === "eq") rows = rows.filter((row) => String(row[column]) === operand);
    if (operator === "in") {
      const values = operand.slice(1, -1).split(",").map((value) => value.replace(/^"|"$/g, ""));
      rows = rows.filter((row) => values.includes(String(row[column])));
    }
  }
  const [column, direction] = params.get("order")?.split(",")[0].split(".") ?? [];
  if (column) {
    const sign = direction === "desc" ? -1 : 1;
    rows.sort((a, b) => (a[column] === b[column] ? 0 : a[column] > b[column] ? sign : -sign));
  }
  return rows.slice(0, Number(params.get("limit") ?? rows.length));
}

/** Creates or changes products, as the product form does. */
function writeMenuItem(method, params, body) {
  if (method === "POST") {
    const row = { id: randomUUID(), sort_order: 0, active: true, ...body };
    db.menu_items = [...db.menu_items, row];
    writes.push({ table: "menu_items", method, body });
    return [201];
  }
  if (method !== "PATCH") return [405, { message: "Only insert and update are mocked" }];
  const ids = new Set(queryRows("menu_items", params).map((row) => row.id));
  db.menu_items = db.menu_items.map((row) => (ids.has(row.id) ? { ...row, ...body } : row));
  writes.push({ table: "menu_items", method, body });
  return [204];
}

function handle(request, url, body) {
  const account = sessions.get(request.headers.authorization?.replace(/^Bearer /, ""));
  const { pathname, searchParams } = url;

  if (pathname === "/auth/v1/token") {
    const found = USERS.find((entry) =>
      searchParams.get("grant_type") === "refresh_token"
        ? entry.id === body?.refresh_token
        : entry.email === body?.email && body?.password === PASSWORD,
    );
    return found
      ? [200, createSession(found)]
      : [400, { code: "invalid_credentials", message: "Invalid login credentials" }];
  }
  if (pathname === "/auth/v1/user") {
    return account ? [200, account] : [401, { message: "Not signed in" }];
  }
  if (pathname === "/auth/v1/logout") return [204];

  if (pathname === "/__mock/state") {
    if (request.method === "POST") failWrites = Boolean(body?.failWrites);
    return [200, { failWrites, writes, settings: db.site_settings }];
  }

  const table = pathname.match(/^\/rest\/v1\/(\w+)$/)?.[1];
  if (!table) return [404, { message: "Not part of the mock" }];
  if (request.method === "GET" || request.method === "HEAD") {
    return [200, queryRows(table, searchParams)];
  }

  // Mirrors the write policies, is_halfway_admin().
  if (!WRITABLE.includes(table) || account?.app_metadata.role !== "halfway_admin") {
    return [403, { code: "42501", message: "new row violates row-level security policy" }];
  }
  if (failWrites) return [500, { code: "XX000", message: "Simulated write failure" }];
  if (table === "menu_items") return writeMenuItem(request.method, searchParams, body);
  if (request.method !== "POST") return [405, { message: "Only upsert is mocked" }];

  const rows = [body].flat();
  for (const row of rows) {
    db.site_settings = [...db.site_settings.filter((entry) => entry.key !== row.key), row];
    writes.push(row.key);
  }
  return [201, rows.map(({ key }) => ({ key }))];
}

createServer(async (request, response) => {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  response.setHeader("Access-Control-Allow-Origin", request.headers.origin ?? "*");
  response.setHeader("Access-Control-Allow-Methods", "GET, HEAD, POST, PATCH, DELETE");
  response.setHeader(
    "Access-Control-Allow-Headers",
    request.headers["access-control-request-headers"] ?? "*",
  );
  if (request.method === "OPTIONS") return response.writeHead(204).end();

  try {
    const text = Buffer.concat(chunks).toString();
    const url = new URL(request.url, `http://127.0.0.1:${PORT}`);
    let [status, payload] = handle(request, url, text ? JSON.parse(text) : null);
    if (Array.isArray(payload)) {
      response.setHeader("Content-Range", `0-${payload.length}/${payload.length}`);
      if (request.headers.accept?.includes("vnd.pgrst.object")) {
        if (payload.length === 1) payload = payload[0];
        else [status, payload] = [406, { code: "PGRST116", message: "Not one row" }];
      }
    }
    response.writeHead(status, { "Content-Type": "application/json" });
    response.end(payload === undefined ? undefined : JSON.stringify(payload));
  } catch {
    response.writeHead(400).end();
  }
}).listen(PORT, "127.0.0.1", () => {
  console.log(`Mock Supabase on http://127.0.0.1:${PORT} (changes stay in memory)`);
  console.log(`Sign in with ${USERS.map((entry) => entry.email).join(" or ")} / ${PASSWORD}`);
});
