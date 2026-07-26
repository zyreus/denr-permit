import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import path from 'path';
import { fileURLToPath } from 'url';
import session from 'express-session';
import { env } from './config/env.js';
import routes from './routes/index.js';
import { errorHandler, notFound } from './middlewares/errorHandler.js';
import { resolvePermitModule } from './utils/permitModule.js';
import { asyncLocalStorage } from './config/database.js';
import { startCronJobs } from './services/cronService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

if (env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

// Security + performance middleware
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(compression({ threshold: 1024 }));
app.use(cors({
  origin: env.NODE_ENV === 'development'
    ? (origin, callback) => {
        if (!origin || /^http:\/\/localhost(:\d+)?$/.test(origin)) {
          callback(null, true);
        } else {
          callback(new Error('Not allowed by CORS'));
        }
      }
    : env.CLIENT_URL,
  credentials: true,
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests, please try again later' },
});
app.use('/api/', limiter);

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many login attempts' },
});
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/refresh', authLimiter);
app.use('/api/auth/forgot-password', authLimiter);

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Session storage for selected permit module
app.use(session({
  name: 'denr_session',
  secret: env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: env.NODE_ENV === 'production',
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  },
}));

app.use((req, res, next) => {
  // The module is selected explicitly after login.  Never silently write a
  // fallback into the session or a request can leak into the wood database.
  const module = resolvePermitModule(req);
  req.permitModule = module;
  asyncLocalStorage.run({ permitModule: module || 'wood' }, () => next());
});

// Static files (immutable cache for processed images)
app.use('/uploads', express.static(path.join(__dirname, '../uploads'), {
  maxAge: env.NODE_ENV === 'production' ? '7d' : 0,
  etag: true,
}));

// Serve React build in production
if (env.NODE_ENV === 'production') {
  const clientBuild = path.join(__dirname, '../../client/dist');
  app.use(express.static(clientBuild, { maxAge: '1d', etag: true }));
}

// API routes
app.use('/api', routes);

// SPA fallback
if (env.NODE_ENV === 'production') {
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../../client/dist/index.html'));
  });
}

app.use(notFound);
app.use(errorHandler);

// Start cron jobs
startCronJobs();

const PORT = env.PORT;
app.listen(PORT, () => {
  console.log(`🌿 DENR Permit System API running on port ${PORT}`);
  console.log(`   Environment: ${env.NODE_ENV}`);
});

export default app;
