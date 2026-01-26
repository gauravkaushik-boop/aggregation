const express = require("express");
const axios = require("axios");
const { Transform } = require("stream");

const router = express.Router();

function createBase64Transform() {
  let leftover = Buffer.alloc(0);

  return new Transform({
    transform(chunk, encoding, callback) {
      const buffer = Buffer.concat([leftover, chunk]);
      const validLength = buffer.length - (buffer.length % 3);

      const toEncode = buffer.slice(0, validLength);
      leftover = buffer.slice(validLength);

      if (toEncode.length > 0) {
        callback(null, toEncode.toString("base64"));
      } else {
        callback();
      }
    },
    flush(callback) {
      if (leftover.length > 0) {
        callback(null, leftover.toString("base64"));
      } else {
        callback();
      }
    }
  });
}

router.get("/aa/aggregated-response", async (req, res) => {
  try {
    res.setHeader("Content-Type", "application/x-ndjson");

    const write = (obj) => {
      res.write(JSON.stringify(obj) + "\n");
    };

    /* ---------- STATEMENT ---------- */
    const statementRes = await axios.get(
      "http://localhost:3000/internal/statement?count=5000"
    );

    write({
      type: "statement",
      data: statementRes.data
    });

    /* ---------- ANALYTICS ---------- */
    const analyticsRes = await axios.get(
      "http://localhost:3000/internal/analytics?count=5000"
    );

    write({
      type: "analytics",
      data: analyticsRes.data
    });

    /* ---------- DOCUMENT META ---------- */
    write({
      type: "document-meta",
      data: {
        filename: "statement.pdf",
        sizeMB: 750,
        encoding: "base64"
      }
    });

    /* ---------- DOCUMENT STREAM ---------- */
    const documentRes = await axios.get(
      "http://localhost:3000/internal/document?mb=750",
      { responseType: "stream" }
    );

    const base64Transform = createBase64Transform();

    documentRes.data.pipe(base64Transform);

    base64Transform.on("data", (chunk) => {
      write({
        type: "document-chunk",
        data: chunk.toString()
      });
    });

    await new Promise((resolve, reject) => {
      const onClose = () => {
        documentRes.data.destroy();
        reject(new Error("Client disconnected"));
      };

      req.on("close", onClose);

      base64Transform.on("end", () => {
        req.off("close", onClose);
        resolve();
      });

      base64Transform.on("error", reject);
    });

    /* ---------- END ---------- */
    write({ type: "end" });
    res.end();

  } catch (err) {
    if (err.message === "Client disconnected") {
      return;
    }

    if (!res.headersSent) {
      res.status(500).json({ error: "Aggregation failed" });
    } else {
      res.destroy();
    }
  }
});

module.exports = router;
