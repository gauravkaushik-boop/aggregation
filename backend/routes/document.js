const express = require("express");
const { Readable } = require("stream");
const router = express.Router();
const { randomUUID } = require("crypto");
const { pool } = require("../utils/db");

router.get("/internal/document", (req, res) => {
  try {
    const mb = Number(req.query.mb || 5);
    const targetBytes = mb * 1024 * 1024;

    const requestId = req.query.requestId || req.get("X-Request-ID") || randomUUID();
    const startTime = Date.now();
    let streamFinished = false; // Flag to track successful completion
    let bytesSent = 0; // Counter for transferred bytes

    pool.query("INSERT INTO req_logs SET ?", {
      request_id: requestId,
      timestamp: new Date(),
      log_source: "document",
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

    console.log("[DOC] Streaming", mb, "MB PDF");

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      'inline; filename="statement.pdf"'
    );

    const pdf = Buffer.from(
      `%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [3 0 R] /Count 1 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Contents 4 0 R >>
endobj
4 0 obj
<< /Length 44 >>
stream
BT
/F1 12 Tf
72 120 Td
(AA Aggregation PDF Preview) Tj
ET
endstream
endobj
xref
0 5
0000000000 65535 f
0000000010 00000 n
0000000060 00000 n
0000000117 00000 n
0000000210 00000 n
trailer
<< /Size 5 /Root 1 0 R >>
startxref
300
%%EOF
`
    );

    function* generator() {
      yield pdf;
      let remaining = targetBytes - pdf.length;
      while (remaining > 0) {
        const size = Math.min(64 * 1024, remaining);
        yield Buffer.alloc(size);
        remaining -= size;
      }
    }

    const stream = Readable.from(generator());

    // Track the data as it's being sent
    stream.on('data', (chunk) => {
      bytesSent += chunk.length;
    });

    // Status: 'Finished' - Stream completed successfully
    res.on("finish", () => {
      console.log("[DOC] Stream finished successfully");
      streamFinished = true;
      pool.query("INSERT INTO res_logs SET ?", {
        request_id: requestId,
        timestamp: new Date(),
        log_source: "document",
        status_code: 200,
        status: "Finished",
        response_time_ms: Date.now() - startTime,
        response_size_bytes: bytesSent, // Use the final count
        error_message: null,
        payload: JSON.stringify({url: "/internal/document?mb=" + mb, size_bytes: targetBytes}),
      }).catch((dbErr) => {
        console.error(`[DB_LOG_FAILURE] RequestID: ${requestId} - Failed to log 'Finished' status:`, dbErr.message);
      });
    });

    // Status: 'Partial' - Stream was closed before it could finish
    res.on("close", () => {
      if (!streamFinished) {
        pool.query("INSERT INTO res_logs SET ?", {
          request_id: requestId,
          timestamp: new Date(),
          status_code: res.statusCode,
          status: "Partial",
          response_time_ms: Date.now() - startTime,
          response_size_bytes: bytesSent, // Use the partial count
          error_message: "Stream closed prematurely",
          payload: JSON.stringify({url: "/internal/document?mb=" + mb, size_bytes: targetBytes}),
          log_source: "document",
        }).catch((dbErr) => {
          console.error(`[DB_LOG_FAILURE] RequestID: ${requestId} - Failed to log 'Partial' status:`, dbErr.message);
        });
      }
    });

    // Status: 'Error' - An error occurred during streaming
    stream.on("error", (err) => {
      console.error("[DOCUMENT_STREAM] Error:", err.message);
      if (!res.headersSent) {
        res.status(500).json({ error: "Failed to generate document stream" });
      }
      pool.query("INSERT INTO res_logs SET ?", {
        request_id: requestId,
        timestamp: new Date(),
        log_source: "document",
        status_code: 500,
        status: "Error",
        response_time_ms: Date.now() - startTime,
        response_size_bytes: bytesSent, // Use the partial count
        error_message: err.message,
        payload: JSON.stringify({ error: "Failed to generate document stream" }),
      }).catch((dbErr) => {
        console.error(`[DB_LOG_FAILURE] RequestID: ${requestId} - Failed to log 'Error' status:`, dbErr.message);
      });
    });

    stream.pipe(res);
  } catch (err) {
    console.error("[DOCUMENT] Error:", err.message);
    // Also log this synchronous error to the database
    pool.query("INSERT INTO res_logs SET ?", {
      request_id: requestId,
      timestamp: new Date(),
      log_source: "document",
      status_code: 500,
      status: "Error",
      response_time_ms: Date.now() - startTime,
      response_size_bytes: 0,
      error_message: err.message,
      payload: JSON.stringify({ error: "Failed to generate document" }),
    }).catch((dbErr) => {
      console.error(`[DB_LOG_FAILURE] RequestID: ${requestId} - Failed to log 'Error' status:`, dbErr.message);
    });

    if (!res.headersSent) {
      res.status(500).json({ error: "Failed to generate document" });
    }
  }
});

module.exports = router;
