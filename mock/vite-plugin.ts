
import { readFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import { MockApi, type MockRequest, type MockResponse } from './api';
import type { MediaData } from './media-types';
import type { SeedData } from './seed-types';

const API_PREFIX = '/api/v1';
const MAX_BODY_BYTES = 2 * 1024 * 1024;

function readCookies(header: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!header) return result;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    const name = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (name) {
      try {
        result[name] = decodeURIComponent(value);
      } catch {
        result[name] = value;
      }
    }
  }
  return result;
}

async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as string);
    size += buffer.length;
    if (size > MAX_BODY_BYTES) throw new Error('body_too_large');
    chunks.push(buffer);
  }
  return Buffer.concat(chunks).toString('utf8');
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

function sendResponse(res: ServerResponse, response: MockResponse): void {
  res.statusCode = response.status;
  const headers = response.headers ?? {};
  for (const [name, value] of Object.entries(headers)) res.setHeader(name, value);
  if (response.body === undefined || response.status === 204) {
    res.end();
    return;
  }
  if (typeof response.body === 'string') {
    if (!res.getHeader('Content-Type')) res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end(response.body);
    return;
  }
  if (!res.getHeader('Content-Type')) res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(response.body));
}

export function mockApiPlugin(): Plugin {
  let api: MockApi | null = null;
  const getApi = (): MockApi => {
    if (!api) {
      const seedUrl = new URL('./seed.json', import.meta.url);
      const seed = JSON.parse(readFileSync(fileURLToPath(seedUrl), 'utf8')) as SeedData;
      const mediaUrl = new URL('./media.json', import.meta.url);
      const media = JSON.parse(readFileSync(fileURLToPath(mediaUrl), 'utf8')) as MediaData;
      api = new MockApi(seed, media);
    }
    return api;
  };

  const middleware = async (req: IncomingMessage, res: ServerResponse, next: (err?: unknown) => void) => {
    let url: URL;
    try {
      url = new URL(req.url ?? '/', 'http://localhost');
    } catch {
      next();
      return;
    }
    if (url.pathname !== API_PREFIX && !url.pathname.startsWith(`${API_PREFIX}/`)) {
      next();
      return;
    }
    const method = (req.method ?? 'GET').toUpperCase();
    try {
      let body: unknown;
      if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
        const raw = await readBody(req);
        if (raw.trim() !== '') {
          try {
            body = JSON.parse(raw);
          } catch {
            sendJson(res, 400, {
              error: { code: 'invalid_json', message: 'Тело запроса должно быть корректным JSON.' },
            });
            return;
          }
        }
      }
      const basePath = url.pathname.slice(API_PREFIX.length) || '/';
      const request: MockRequest = {
        method,
        path: basePath,
        query: url.searchParams,
        body,
        cookies: readCookies(req.headers.cookie),
        authorization: typeof req.headers.authorization === 'string' ? req.headers.authorization : undefined,
      };
      const response = getApi().handle(request);
      sendResponse(res, response);
    } catch (error) {
      const code = error instanceof Error && error.message === 'body_too_large' ? 413 : 500;
      const message = code === 413
        ? 'Тело запроса слишком велико.'
        : 'Внутренняя ошибка демонстрационного API.';
      sendJson(res, code, { error: { code: code === 413 ? 'payload_too_large' : 'internal_error', message } });
    }
  };

  return {
    name: 'assrkt-mock-api',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        void middleware(req, res, next);
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        void middleware(req, res, next);
      });
    },
  };
}
