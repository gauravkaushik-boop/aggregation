const express = require("express");
const axios = require("axios");
const { randomUUID } = require("crypto");
const { pool } = require("../utils/db");
const router = express.Router();

router.get("/aa/aggregated-response", async (req, res) => {
  // const requestId = res.locals.requestId;

  const requestId = randomUUID();
  const startTime = Date.now();
  let errorForLogging = null;
  let responseBodyForLogging = null; // Variable to hold the response body

  pool.query("INSERT INTO api_logs SET ?", {
    request_id: requestId,
    timestamp: new Date(),
  }).catch((dbErr) => {
    console.error(
      `[DB_LOG_FAILURE] RequestID: ${requestId} - Failed to log to api_log table:`,
      dbErr.message
    );
  });

  pool.query("INSERT INTO req_logs SET ?", {
    request_id: requestId,
    timestamp: new Date(),
    log_source: "aggregator",
    client_ip: req.ip,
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
      log_source: "aggregator",
    }
    pool.query("INSERT INTO res_logs SET ?", logData).catch((dbErr) => {
      console.error(
        `[DB_LOG_FAILURE] RequestID: ${requestId} - Failed to log to res_logs table:`,
        dbErr.message
      );
    });
  });


  try {
    const results = await Promise.allSettled([
      axios.get("http://localhost:3000/internal/statement?count=1", {
        headers: { "X-Request-ID": requestId },
      }),
      axios.get("http://localhost:3000/internal/analytics?count=1", {
        headers: { "X-Request-ID": requestId },
      }),
    ]);

    const statementResult = results[0];
    const analyticsResult = results[1];

    // Capture the successful response body before sending
    responseBodyForLogging = {
      statement: statementResult.value.data,
      analytics: analyticsResult.value.data,
      document: {
        filename: "statement.pdf",
        sizeMB: 750,
        downloadUrl: `/internal/document?requestId=${requestId}&mb=700`,
        contentType: "application/pdf",
      },
    };
    res.json(responseBodyForLogging);

  } catch (err) {
    errorForLogging = err;
    console.error(`[AGGREGATOR] RequestID: ${requestId} - Failed:`, err.message);
    
    // Capture the error response body before sending
    responseBodyForLogging = { error: "Aggregation failed", detail: err.message, requestId };
    res.status(500).json(responseBodyForLogging);
  }
});

module.exports = router;
