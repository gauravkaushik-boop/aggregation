const { randomUUID } = require("crypto");
const { pool } = require("./db");

function requestLogger(req, res, next) {
  const startTime = Date.now();
  const requestId = req.query.requestId || req.get("X-Request-ID") || randomUUID();

  res.locals.requestId = requestId;

  let errorForLogging = null;

  res.on("finish", () => {
    const logData = {
      request_id: requestId,
      timestamp: new Date(startTime),
      client_ip: req.ip,
      method: req.method,
      url: req.originalUrl.split("?")[0],
      query_params: JSON.stringify(req.query),
      http_version: req.httpVersion,
      status_code: res.statusCode,
      response_time_ms: Date.now() - startTime,
      response_size_bytes: res.get("Content-Length") || 0,
      user_agent: req.get("user-agent"),
      process_memory_usage: JSON.stringify(process.memoryUsage()),
      error_message: errorForLogging?.message,
    };

    pool.query("INSERT INTO api_logs SET ?", logData).catch((dbErr) => {
      console.error(
        `[DB_LOG_FAILURE] RequestID: ${requestId} - Failed to log to database:`,
        dbErr.message
      );
    });
  });
  res.captureError = (err) => {
    errorForLogging = err;
  };

  next();
}

module.exports = { requestLogger };
