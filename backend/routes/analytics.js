const express = require("express");
const router = express.Router();
const { randomUUID } = require("crypto");
const { pool } = require("../utils/db");

router.get("/internal/analytics", (req, res) => {
  try {
    const count = Number(req.query.count || 1);
    const requestId = req.get("X-Request-ID") || randomUUID();
    const startTime = Date.now();
    let errorForLogging = null;
    let responseBodyForLogging = null;

    pool.query("INSERT INTO req_logs SET ?", {
      request_id: requestId,
      timestamp: new Date(),
      log_source: "analytics",
      method: req.method,
      url: req.originalUrl.split("?")[0],
      query_params: JSON.stringify(req.query),
      header_params: JSON.stringify(req.headers),
    }).catch((dbErr) => {
      console.error(
        `[DB_LOG_FAILURE] RequestID: ${requestId} - Failed to log to req_logs table:`,
        dbErr.message
      );
    });
    res.on("finish", () => {
      const logData = {
        request_id: requestId,
        timestamp: new Date(),
        status_code: res.statusCode,
        status: "Finished",
        response_time_ms: Date.now() - startTime,
        response_size_bytes: res.get("Content-Length") || 0,
        error_message: errorForLogging ? errorForLogging.message : null,
        payload: responseBodyForLogging ? JSON.stringify(responseBodyForLogging) : null,
        log_source: "analytics",
      }
      pool.query("INSERT INTO res_logs SET ?", logData).catch((dbErr) => {
        console.error(
          `[DB_LOG_FAILURE] RequestID: ${requestId} - Failed to log to res_logs table:`,
          dbErr.message
        );
      });
    });

    const insights = [];

    for (let i = 0; i < count; i++) {
      insights.push({
        category: `category_${i}`,
        totalSpent: Math.random() * 100000,
        transactionCount: Math.floor(Math.random() * 500),
      });
    }

    responseBodyForLogging = { userId: "USER123", insights }; 
    
    res.json(responseBodyForLogging);
  } catch (err) {
    errorForLogging = err;
    console.error("[ANALYTICS] Error:", err.message);
    responseBodyForLogging = { error: "Failed to generate analytics data", detail: err.message, requestId };
    res.status(500).json(responseBodyForLogging);
  }
});

module.exports = router;