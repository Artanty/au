import express from 'express';
import dotenv from 'dotenv';
import authToken from './routes/authToken';
import authCookies from './routes/authCookies';
import tokenShare from './routes/tokenShare';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import checkDBConnection from './core/db_check_connection';
import userRoutes from './routes/userRoutes';
import providerRoutes from './routes/providerRoutes'

dotenv.config();

const app = express();
const PORT = (process.env.HST_PORT ?? process.env.PORT) || 3000;

// Global Middlewares
app.use(express.json());
app.use(cookieParser());

// authCookies middleware
const allowedOrigins = [
  /^https?:\/\/localhost:4204$/,
  /^https?:\/\/localhost:4222$/,
  'http://localhost:4204',
  'http://localhost:4222'
];

const corsOptions = {
  origin: allowedOrigins, // Allow requests from these origins
  credentials: true, // Allow credentials (cookies)
};

// CORS_ORIGINS: comma list of exact origins allowed to call the API from a browser.
// '*' or unset = open (dev default). Entry may end with ':*' to allow any local port.
const apiOrigins = ((process.env.PRJ_AU_CORS_ORIGINS ?? process.env.CORS_ORIGINS) || '')
  .split(',').map(s => s.trim()).filter(Boolean);
const apiCors = apiOrigins.length === 0 || apiOrigins.includes('*')
  ? cors()
  : cors({
      origin: (origin, cb) => {
        const ok = !origin || apiOrigins.some(o =>
          o.endsWith(':*') ? origin.startsWith(o.slice(0, -1)) : origin === o
        );
        cb(ok ? null : new Error('Not allowed by CORS'), ok);
      },
    });

// Routes
// nginx serves the slot behind a path prefix (HST_API_PREFIX, e.g. /au on
// 87-249-53-180.sslip.io) and proxies it INTACT — the app must mount its routes
// under the same prefix (plst's PRJ_PLST_API_PREFIX convention). Empty = root.
const API_PREFIX = (process.env.HST_API_PREFIX ?? '').replace(/\/+$/, '');

app.use(`${API_PREFIX}/auth-token`, apiCors, authToken);
app.use(`${API_PREFIX}/auth-cookies`, cors(corsOptions), authCookies);
app.use(`${API_PREFIX}/token-share`, apiCors, tokenShare);
app.use(`${API_PREFIX}/api/users`, apiCors, userRoutes);
app.use(`${API_PREFIX}/provider`, apiCors, providerRoutes);

// Start the server
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
  checkDBConnection();
});