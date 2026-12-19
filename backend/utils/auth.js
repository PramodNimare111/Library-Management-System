import crypto from "crypto";
import User from "../models/User.js";

/*
 * Lightweight signed-token authentication (no extra dependencies).
 * The token is an HMAC-SHA256 signed, base64url payload containing the
 * user's id and role. It is sent by the client as `Authorization: Bearer ...`.
 */
/* Read at call time so dotenv has loaded before the secret is resolved */
const getSecret = () =>
  process.env.AUTH_SECRET ||
  process.env.JWT_SECRET ||
  "libro-development-secret-change-me";
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const encode = (value) =>
  Buffer.from(value, "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");

const decode = (value) => {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/");
  const padLength = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + "=".repeat(padLength), "base64").toString("utf8");
};

const sign = (payload) =>
  crypto.createHmac("sha256", getSecret()).update(payload).digest("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");

export const signToken = (user, ttlMs = TOKEN_TTL_MS) => {
  const payload = encode(
    JSON.stringify({
      id: String(user._id),
      isAdmin: user.isAdmin === true,
      exp: Date.now() + ttlMs,
    })
  );
  return `${payload}.${sign(payload)}`;
};

export const verifyToken = (token) => {
  if (typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, signature] = parts;
  const expected = sign(payload);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(decode(payload));
    if (!data || !data.id || typeof data.exp !== "number") return null;
    if (data.exp < Date.now()) return null;
    return data;
  } catch {
    return null;
  }
};

const extractToken = (req) => {
  const header = req.headers?.authorization || req.headers?.Authorization;
  if (typeof header === "string" && header.startsWith("Bearer ")) {
    return header.slice(7).trim();
  }
  return null;
};

/* Attaches req.user when a valid token is present; never fails public routes */
export const attachUser = async (req, res, next) => {
  try {
    const token = extractToken(req);
    if (!token) {
      req.user = null;
      return next();
    }
    const payload = verifyToken(token);
    if (!payload) {
      req.user = null;
      return next();
    }
    const user = await User.findById(payload.id).select(
      "-password -activeTransactions -prevTransactions"
    );
    req.user = user || null;
  } catch (err) {
    req.user = null;
  }
  next();
};

export const requireAuth = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json("Please sign in to continue");
  }
  next();
};

export const requireAdmin = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json("Please sign in to continue");
  }
  if (!req.user.isAdmin) {
    return res.status(403).json("Admin access is required");
  }
  next();
};

export const isSelfOrAdmin = (req, userId) =>
  Boolean(
    req.user &&
      (req.user.isAdmin || String(req.user._id) === String(userId))
  );
