const express = require("express");
const router = express.Router();
const { randomUUID } = require("crypto");
const { pool } = require("../utils/db");
const { log } = require("console");
const PORT = 3000;

router.get("/internal/statement", (req, res) => {
  try {
    // throw new Error("Simulated failure in statement service");
    const count = Number(req.query.count || 1);
    const requestId = req.get("X-Request-ID") || randomUUID();
    const startTime = Date.now();
    let errorForLogging = null;
    let responseBodyForLogging = null;

    pool.query("INSERT INTO req_logs SET ?", {
      request_id: requestId,
      timestamp: new Date(),
      log_source: "statement",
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

    const transactions = [];

    for (let i = 0; i < count; i++) {
      transactions.push({
        id: i,
        amount: Math.floor(Math.random() * 10000),
        mode: "UPI",
        merchant: "Test Merchant",
        timestamp: Date.now(),
      });
    }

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
        log_source: "statement",
      }
      pool.query("INSERT INTO res_logs SET ?", logData).catch((dbErr) => {
        console.error(
          `[DB_LOG_FAILURE] RequestID: ${requestId} - Failed to log to res_logs table:`,
          dbErr.message
        );
      }
      );
    });
    responseBodyForLogging = {
      accountId: "ACC123",
      transactions,
    };
    res.json(responseBodyForLogging);
  } catch (err) {
    errorForLogging = err;

    console.error("[STATEMENT] Error:", err.message);
    responseBodyForLogging = { error: "Failed to generate statement data", detail: err.message, requestId };
    res.status(500).json(responseBodyForLogging);
  }
});

module.exports = router;