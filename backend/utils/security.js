/*
 * Security headers, CORS allow-list and a small sign-in rate limiter.
 * Kept dependency-free so the deploy doesn't need extra installs.
 */
const parseOrigins = (value) =>
  String(value || "")
    .split(",")
    .map((origin) => origin.trim().replace(/\/$/, ""))
    .filter(Boolean);

const configuredOrigins = () => [
  ...parseOrigins(process.env.CORS_ORIGINS),
  ...parseOrigins(process.env.CLIENT_URL),
];

const isVercelOrigin = (origin) =>
  /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin);

export const allowedOrigins = () => {
  const configured = configuredOrigins();
  if (configured.length > 0) return configured;
  return ["http://localhost:3000", "http://127.0.0.1:3000"];
};

export const corsOrigin = (origin, callback) => {
  /* Same-origin/server-to-server requests have no Origin header */
  if (!origin) return callback(null, true);
  const normalized = String(origin).replace(/\/$/, "");

  /* Explicit allow-list when configured (comma separated URLs) */
  const configured = configuredOrigins();
  if (configured.length > 0) {
    return callback(null, configured.includes(normalized));
  }

  if (process.env.NODE_ENV === "production") {
    /* Default production allow-list keeps the Vercel + Render deployment
       working without letting arbitrary websites call the API. */
    return callback(null, isVercelOrigin(normalized));
  }

  const local = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(normalized);
  return callback(null, local || isVercelOrigin(normalized));
};

export const securityHeaders = (req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-XSS-Protection", "0");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (process.env.NODE_ENV === "production") {
    res.setHeader(
      "Strict-Transport-Security",
      "max-age=15552000; includeSubDomains"
    );
  }
  res.removeHeader("X-Powered-By");
  next();
};

const signinFailures = new Map();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 20;

const clientKey = (req) =>
  req.ip ||
  String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() ||
  req.socket?.remoteAddress ||
  "unknown";

/* Counts failed attempts; successful sign-ins reset the counter for the IP */
export const signinRateLimiter = (req, res, next) => {
  const key = clientKey(req);
  const now = Date.now();
  const entry = signinFailures.get(key);
  if (entry && entry.resetAt <= now) {
    signinFailures.delete(key);
  }
  const current = signinFailures.get(key);
  if (current && current.count >= MAX_ATTEMPTS) {
    const retryAfter = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
    res.setHeader("Retry-After", String(retryAfter));
    return res.status(429).json("Too many sign-in attempts. Please try again later.");
  }
  next();
};

export const recordFailedSignin = (req) => {
  const key = clientKey(req);
  const now = Date.now();
  const entry = signinFailures.get(key);
  if (!entry || entry.resetAt <= now) {
    signinFailures.set(key, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    entry.count += 1;
  }
};

export const resetSigninFailures = (req) => {
  signinFailures.delete(clientKey(req));
};
