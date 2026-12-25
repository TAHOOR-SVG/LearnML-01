import crypto from 'node:crypto';
import type { Express } from 'express';
import serverless from 'serverless-http';
import { createTutorApp } from '../../src/server/apiApp';
import { AdminStore } from '../../src/server/admin/adminStore';
import { CertificationStore } from '../../src/server/certStore';

export interface NetlifyV2Context {
  ip?: string;
  requestId?: string;
  deploy?: {
    context?: string;
    id?: string;
  };
}

interface ServerlessV2Result {
  statusCode: number;
  headers?: Record<string, string | number | boolean>;
  cookies?: string[];
  body?: string;
  isBase64Encoded?: boolean;
}

const serverlessOptions = { binary: ['application/pdf', 'application/octet-stream', 'image/*'] };

function createDefaultApp() {
  const certStore = new CertificationStore();
  return createTutorApp(undefined, certStore, new AdminStore({ certStore }));
}

export function createWebRequestBridge(app?: Express) {
  let sls = app ? serverless(app, serverlessOptions) : undefined;

  return async (req: Request, context: NetlifyV2Context = {}): Promise<Response> => {
    if (context.deploy?.context) {
      process.env.CONTEXT = context.deploy.context;
    }
    if (context.deploy?.id) {
      process.env.DEPLOY_ID = context.deploy.id;
    }
    // The certification and admin stores choose their namespace at construction.
    sls ??= serverless(createDefaultApp(), serverlessOptions);

    const url = new URL(req.url);
    const headersObj: Record<string, string> = {};
    req.headers.forEach((value, key) => {
      headersObj[key.toLowerCase()] = value;
    });

    const method = req.method.toUpperCase();
    let bodyB64 = '';
    if (method !== 'GET' && method !== 'HEAD' && req.body) {
      const buf = Buffer.from(await req.arrayBuffer());
      bodyB64 = buf.toString('base64');
    }

    const sourceIp =
      context.ip ||
      headersObj['x-nf-client-connection-ip'] ||
      headersObj['x-forwarded-for']?.split(',')[0]?.trim() ||
      '127.0.0.1';

    const event = {
      version: '2.0',
      routeKey: '$default',
      rawPath: url.pathname,
      rawQueryString: url.search.startsWith('?') ? url.search.slice(1) : url.search,
      headers: headersObj,
      body: bodyB64,
      isBase64Encoded: Boolean(bodyB64),
      requestContext: {
        requestId: context.requestId || crypto.randomUUID(),
        http: {
          method,
          path: url.pathname,
          sourceIp,
        },
      },
    };

    const result = (await sls(event, context as Record<string, unknown>)) as ServerlessV2Result;
    const responseHeaders = new Headers();
    for (const [key, value] of Object.entries(result.headers || {})) {
      if (value !== undefined && value !== null) {
        responseHeaders.set(key, String(value));
      }
    }
    if (Array.isArray(result.cookies)) {
      for (const cookie of result.cookies) {
        responseHeaders.append('set-cookie', cookie);
      }
    }

    const status = result.statusCode || 200;
    const isNullBodyStatus = status === 204 || status === 205 || status === 304 || (status >= 100 && status < 200);
    const responseBody = isNullBodyStatus
      ? null
      : result.isBase64Encoded
        ? new Uint8Array(Buffer.from(result.body || '', 'base64'))
        : (result.body ?? '');

    return new Response(responseBody, {
      status,
      headers: responseHeaders,
    });
  };
}

export const handleWebRequest = createWebRequestBridge();

export default handleWebRequest;
