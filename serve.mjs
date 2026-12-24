#!/usr/bin/env node
// Zero-dependency static server for previewing OSS Hiring Radar on this computer.
//
//   node serve.mjs                 -> http://127.0.0.1:8080/
//   node serve.mjs --port 9000     -> http://127.0.0.1:9000/
//
// It only serves files inside this folder. The deployed site needs no server: every
// file here is static and can be hosted on GitHub Pages, Netlify or any file host.

import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL(".", import.meta.url)));
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".md": "text/markdown; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".hocon": "text/plain; charset=utf-8",
  ".py": "text/plain; charset=utf-8",
};

function parseArgs(argv) {
  let host = "127.0.0.1";
  let port = Number(process.env.PORT || 8080);
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--port" && argv[i + 1] !== undefined) {
      port = Number(argv[i + 1]);
      i += 1;
    } else if (argv[i] === "--host" && argv[i + 1] !== undefined) {
      host = argv[i + 1];
      i += 1;
    } else if (argv[i] === "--help" || argv[i] === "-h") {
      console.log("Usage: node serve.mjs [--port 8080] [--host 127.0.0.1]");
      process.exit(0);
    } else {
      console.error(`Unknown argument: ${argv[i]}`);
      console.error("Usage: node serve.mjs [--port 8080] [--host 127.0.0.1]");
      process.exit(2);
    }
  }
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    console.error("--port must be a whole number from 0 to 65535.");
    process.exit(2);
  }
  return {host, port};
}

// Same CORS header that GitHub Pages and the Netlify _headers file send for these
// static files, so the agent files can be read from another origin on localhost too.
const CORS = {"Access-Control-Allow-Origin": "*"};

function send(response, status, body, headers = {}) {
  response.writeHead(status, {
    "Content-Type": "text/plain; charset=utf-8",
    "Cache-Control": "no-store",
    ...CORS,
    ...headers,
  });
  response.end(body);
}

function resolveRequestPath(rawUrl) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(rawUrl, "http://127.0.0.1").pathname);
  } catch {
    return null;
  }
  const relative = pathname.replace(/^\/+/, "");
  const target = resolve(ROOT, relative || "index.html");
  if (target !== ROOT && !target.startsWith(ROOT + sep)) {
    return null;
  }
  return target;
}

const {host, port} = parseArgs(process.argv.slice(2));

const server = createServer(async (request, response) => {
  if (request.method !== "GET" && request.method !== "HEAD") {
    send(response, 405, "Method not allowed. This is a static site.\n", {Allow: "GET, HEAD"});
    return;
  }
  let target = resolveRequestPath(request.url || "/");
  if (!target) {
    send(response, 403, "Forbidden.\n");
    return;
  }
  try {
    let info = await stat(target);
    if (info.isDirectory()) {
      target = resolve(target, "index.html");
      info = await stat(target);
    }
    if (!info.isFile()) {
      send(response, 404, "Not found.\n");
      return;
    }
    const body = request.method === "HEAD" ? null : await readFile(target);
    const type = TYPES[extname(target).toLowerCase()] || "application/octet-stream";
    response.writeHead(200, {
      "Content-Type": type,
      "Content-Length": info.size,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...CORS,
    });
    response.end(body);
  } catch (error) {
    if (error && (error.code === "ENOENT" || error.code === "ENOTDIR")) {
      send(response, 404, "Not found.\n");
    } else {
      console.error(error);
      send(response, 500, "Server error.\n");
    }
  }
});

server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(`Port ${port} is in use. Try: node serve.mjs --port 8081`);
  } else {
    console.error(error);
  }
  process.exit(1);
});

server.listen(port, host, () => {
  const address = server.address();
  const shown = typeof address === "object" && address ? address.port : port;
  console.log(`OSS Hiring Radar preview: http://${host}:${shown}/`);
  console.log("Press Ctrl+C to stop.");
});
