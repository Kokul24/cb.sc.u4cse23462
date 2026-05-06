const axios = require('axios');

// ── Hardcoded Log API endpoint ──────────────────────────────────────────
const LOG_API_URL = 'http://20.207.122.201/evaluation-service/logs';

/**
 * Reusable Logging Middleware
 *
 * Sends a structured log entry to the remote evaluation-service log API.
 * This function captures the entire lifecycle of significant events within
 * the application — from successful operations to warnings, informational
 * messages, and debugging details.
 *
 * @param {string} stack   - The application layer  ("backend", "frontend", "db")
 * @param {string} level   - Severity level          ("info", "warn", "error", "fatal", "debug")
 * @param {string} pkg     - The package / module     ("handler", "db", "scheduler", "router")
 * @param {string} message - Descriptive log message
 *
 * @example
 *   Log("backend", "error", "handler", "received string, expected bool")
 *   Log("backend", "fatal", "db",      "Critical database connection failure.")
 *   Log("backend", "info",  "server",  "Server started on port 5000")
 */
async function Log(stack, level, pkg, message) {
  try {
    await axios.post(LOG_API_URL, {
      stack,
      level,
      package: pkg,
      message,
    }, {
      headers: {
        'access-code': process.env.ACCESS_CODE || 'PTBMmQ'
      }
    });
  } catch (err) {
    // Fallback to console so logging failures never crash the app
    console.error(
      `[LogMiddleware] Failed to send log to remote server: ${err.message}`,
      { stack, level, package: pkg, message }
    );
  }
}

module.exports = { Log };
