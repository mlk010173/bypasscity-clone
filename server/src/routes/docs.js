import { Router } from 'express';
import { config } from '../config.js';
import { providers } from '../registry.js';

export const docs = Router();

docs.get('/openapi.json', (req, res) => {
  res.json({
    openapi: '3.0.3',
    info: { title: `${config.siteName} API`, version: config.version, description: 'Ad-link bypass and paste extraction API.' },
    servers: [{ url: '/' }],
    paths: {
      '/api/health': { get: { summary: 'Service status', responses: { 200: { description: 'OK' } } } },
      '/api/available': { get: { summary: 'Supported provider names', responses: { 200: { description: 'OK' } } } },
      '/api/list': { get: { summary: 'Providers with domains, kind and tier', responses: { 200: { description: 'OK' } } } },
      '/api/providers': { get: { summary: 'Full provider catalog plus engine capabilities', responses: { 200: { description: 'OK' } } } },
      '/api/challenge': { get: { summary: 'Proof-of-work challenge (when REQUIRE_POW=true)', responses: { 200: { description: 'OK' } } } },
      '/api/bypass': {
        post: {
          summary: 'Bypass one link',
          requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['url'], properties: { url: { type: 'string' }, nocache: { type: 'boolean' } } } } } },
          responses: { 200: { description: 'Result with type link | paste | text | json' }, 422: { description: 'No destination found' }, 429: { description: 'Rate limited' } }
        }
      },
      '/api/bypass/stream': { post: { summary: 'Same as /api/bypass but streams progress over SSE', responses: { 200: { description: 'text/event-stream' } } } },
      '/api/batch': { post: { summary: `Bypass up to ${config.batchMax} links`, responses: { 200: { description: 'OK' } } } },
      '/api/paste': { get: { summary: 'Extract a paste body', parameters: [{ name: 'url', in: 'query', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'OK' } } } },
      '/api/stats': { get: { summary: 'Cache and provider counters', responses: { 200: { description: 'OK' } } } }
    },
    'x-providers': providers.map((p) => ({ name: p.name, tier: p.tier, domains: p.domains }))
  });
});
