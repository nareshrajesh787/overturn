/** Serves one case over MCP on this machine only, at a URL that cannot be guessed. */
import { randomBytes } from 'node:crypto';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { TOOLS, type CaseSession } from './tools.ts';

export interface CaseServer {
  url: string;
  close(): Promise<void>;
}

function mcpFor(session: CaseSession): Server {
  const server = new Server({ name: 'overturn', version: '1.0.0' }, { capabilities: { tools: {} } });
  server.setRequestHandler(ListToolsRequestSchema, () => ({
    tools: TOOLS.map(({ name, description, inputSchema, readOnly }) => ({ name, description, inputSchema, annotations: { readOnlyHint: readOnly } })),
  }));
  server.setRequestHandler(CallToolRequestSchema, ({ params }) => {
    const { ok, output } = session.call(params.name, params.arguments ?? {});
    return { content: [{ type: 'text' as const, text: output }], isError: !ok };
  });
  return server;
}

export async function startCaseServer(session: CaseSession): Promise<CaseServer> {
  const path = `/mcp/${randomBytes(24).toString('base64url')}`;
  let host = '';

  async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    // Foreign Host means DNS rebinding; Origin means a browser page. Neither is our agent.
    if (req.headers.host !== host || req.headers.origin !== undefined) return void res.writeHead(403).end();
    if (req.url !== path) return void res.writeHead(404).end();
    if (req.method !== 'POST') return void res.writeHead(405, { allow: 'POST' }).end();
    const server = mcpFor(session);
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    res.on('close', () => void server.close());
    await server.connect(transport);
    await transport.handleRequest(req, res);
  }

  const http = createServer((req, res) => {
    handle(req, res).catch(() => {
      if (!res.headersSent) res.writeHead(500);
      res.end();
    });
  });
  await new Promise<void>((resolve, reject) => {
    http.once('error', reject);
    http.listen(0, '127.0.0.1', resolve);
  });
  host = `127.0.0.1:${(http.address() as AddressInfo).port}`;
  return {
    url: `http://${host}${path}`,
    close: () => new Promise((resolve) => {
      http.close(() => resolve());
      http.closeAllConnections();
    }),
  };
}
