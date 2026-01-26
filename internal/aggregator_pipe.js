const express = require("express");
const axios = require("axios");
const { Transform } = require("stream");

const router = express.Router();

function pipeStream(readable, writable, req, label) {
  return new Promise((resolve, reject) => {
    let bytes = 0;
    let closed = false;

    const onClose = () => {
      if (closed) return;
      closed = true;
      readable.destroy();
      reject(new Error("Client disconnected"));
    };

    req.on("close", onClose);

    readable.on("data", (chunk) => {
      bytes += chunk.length;
    });

    readable.on("error", reject);
    writable.on("error", reject);

    readable.on("end", () => {
      req.off("close", onClose);
      console.log(
        `[TRANSFERRED] ${label}: ${(bytes / 1024 / 1024).toFixed(2)} MB`
      );
      resolve();
    });

    readable.pipe(writable, { end: false });
  });
}

function createBase64Transform(onSize) {
  let leftover = Buffer.alloc(0);
  let encodedBytes = 0;

  return new Transform({
    transform(chunk, encoding, callback) {
      const buffer = Buffer.concat([leftover, chunk]);
      const validLength = buffer.length - (buffer.length % 3);

      const toEncode = buffer.slice(0, validLength);
      leftover = buffer.slice(validLength);

      if (toEncode.length > 0) {
        const encoded = toEncode.toString("base64");
        encodedBytes += encoded.length;
        callback(null, encoded);
      } else {
        callback();
      }
    },

    flush(callback) {
      if (leftover.length > 0) {
        const encoded = leftover.toString("base64");
        encodedBytes += encoded.length;
        callback(null, encoded);
      } else {
        callback();
      }

      if (onSize) {
        onSize(encodedBytes);
      }
    }
  });
}

router.get("/aa/aggregated-response", async (req, res) => {
  try {
    res.setHeader("Content-Type", "application/json");

    res.write("{");

    res.write('"statement":');
    const statementRes = await axios.get(
      "http://localhost:3000/internal/statement?count=5000",
      { responseType: "stream" }
    );
    await pipeStream(statementRes.data, res, req, "statement");

    res.write(',"analytics":');
    const analyticsRes = await axios.get(
      "http://localhost:3000/internal/analytics?count=5000",
      { responseType: "stream" }
    );
    await pipeStream(analyticsRes.data, res, req, "analytics");

    res.write(',"document":');
    res.write('{"filename":"statement.pdf","sizeMB":750,"data":"');

    const documentRes = await axios.get(
      "http://localhost:3000/internal/document?mb=750",
      { responseType: "stream" }
    );

    let base64Size = 0;

    const base64Transform = createBase64Transform((size) => {
      base64Size = size;
    });

    documentRes.data.pipe(base64Transform);
    await pipeStream(base64Transform, res, req, "document (base64)");

    console.log(
      `[INFO] document base64 size: ${(base64Size / 1024 / 1024).toFixed(2)} MB`
    );

    res.write('"}');
    res.write("}");
    res.end();
  } catch (err) {
    if (err.message === "Client disconnected") return;

    if (!res.headersSent) {
      res.status(500).json({ error: "Aggregation failed" });
    } else {
      res.destroy();
    }
  }
});

module.exports = router;
