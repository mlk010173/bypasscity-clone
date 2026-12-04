import express from 'express';
import cors from 'cors';
import compression from 'compression';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { config } from './config.js';
import { api } from './routes/api.js';
import { docs } from './routes/docs.js';

const app = express();
const here = path.dirname(fileURLToPath(import.meta.url));
const webDist = path.resolve(here, '../../web/dist');

app.disable('x-powered-by');
app.set('trust proxy', true);
app.use(compression());
app.use(cors({
  origin: config.corsOrigins.includes('*') ? true : config.corsOrigins,
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'X-Pow', 'Authorization'],
  maxAge: 86400
}));
app.use(express.json({ limit: '128kb' }));

app.use('/api', api);
app.use(docs);

app.get('/health', (req, res) => res.redirect(307, '/api/health'));

if (existsSync(webDist)) {
  app.use(express.static(webDist, { maxAge: '1h', index: false }));
  app.get('*', (req, res) => res.sendFile(path.join(webDist, 'index.html')));
} else {
  app.get('/', (req, res) => res.type('text/plain').send('API is running. Build the web app with: npm run build'));
}

app.listen(config.port, () => {
  console.log(`[${config.siteName}] listening on http://localhost:${config.port} (pow=${config.requirePow}, browser=${config.browserEngine})`);
});
