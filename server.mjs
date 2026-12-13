// Serves the slate assistant page and the slate's MCP server at /api/mcp. The MCP server answers statelessly
// over Streamable HTTP, one server and transport per request, as the AI Connect web-components example does.
// The visitor's own AI account answers, through AI Wallet: this server holds no provider key.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { prepareMcp } from './cors.mjs';
import { allowRequest } from './rateLimit.mjs';
import { GET_PROJECT, getProject, SEARCH_SLATE, searchSlate, SLATE_TOOLS } from './slate.mjs';

const PORT = Number(process.env.PORT ?? 7107);
// Other sites that may call /api/mcp, separated by commas. Empty: only this server's own page.
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN ?? '';
// The largest MCP request body this server reads.
const MAX_BODY_BYTES = 16 * 1024;

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), geolocation=()',
  'Strict-Transport-Security': 'max-age=31536000',
};

const HANDLERS = { [SEARCH_SLATE]: searchSlate, [GET_PROJECT]: getProject };

function slateServer() {
  const server = new Server({ name: 'gfilmx-slate', version: '0.1.0' }, { capabilities: { tools: {} } });
  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: SLATE_TOOLS }));
  server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
    const handler = HANDLERS[params.name];
    if (!handler) {
      return { isError: true, content: [{ type: 'text', text: `Unknown tool ${params.name}` }] };
    }
    const result = handler(params.arguments ?? {});
    if ('error' in result) {
      return { isError: true, content: [{ type: 'text', text: result.error }] };
    }
    return { content: [{ type: 'text', text: JSON.stringify(result) }] };
  });
  return server;
}

function clientAddress(request) {
  // Behind one proxy, as on Render, the proxy adds the visitor's address last. The earlier entries come from the
  // request itself, so a visitor could write them to dodge the rate limit.
  const forwarded = request.headers['x-forwarded-for'];
  return (typeof forwarded === 'string' ? forwarded.split(',').at(-1).trim() : '') || request.socket.remoteAddress;
}

async function handleMcp(request, response) {
  if (!allowRequest(clientAddress(request))) {
    response.writeHead(429, { 'Retry-After': '60' }).end();
    return;
  }
  if (Number(request.headers['content-length'] ?? 0) > MAX_BODY_BYTES) {
    response.writeHead(413).end();
    return;
  }
  if (prepareMcp(request, response, ALLOWED_ORIGIN)) {
    return;
  }
  const server = slateServer();
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  response.on('close', () => {
    void transport.close();
    void server.close();
  });
  await server.connect(transport);
  await transport.handleRequest(request, response);
}

async function handlePage(pathname, response) {
  if (pathname !== '/' && pathname !== '/index.html') {
    response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Not found');
    return;
  }
  const page = await readFile(new URL('./index.html', import.meta.url));
  response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(page);
}

export function startServer(port = PORT) {
  return createServer((request, response) => {
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
      response.setHeader(name, value);
    }
    const { pathname } = new URL(request.url ?? '/', 'http://localhost');
    const handled = pathname === '/api/mcp' ? handleMcp(request, response) : handlePage(pathname, response);
    handled.catch((error) => {
      console.error(error);
      if (!response.headersSent) {
        response.writeHead(500).end();
      }
    });
  }).listen(port, () => console.log(`GfilmX slate assistant on http://localhost:${port}`));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  startServer();
}
