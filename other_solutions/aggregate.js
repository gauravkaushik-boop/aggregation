const express = require("express");
const axios = require("axios");
const zlib = require("zlib");
const os = require("os");

const router = express.Router();

function pipeStream(readable, writable, req) {
  return new Promise((resolve, reject) => {
    const onClose = () => {
      readable.destroy();
      reject(new Error("Client disconnected"));
    };

    req.on("close", onClose);

    readable.on("error", reject);
    writable.on("error", reject);

    readable.on("end", () => {
      req.off("close", onClose);
      resolve();
    });

    readable.pipe(writable, { end: false });
  });
}


router.get("/aa/aggregated-response", async (req, res) => {
  let out = res;
  try {
    res.setHeader("Content-Type", "application/json");

    out.write('{"statement":');

  
    console.log("[MEMORY] before statement", process.memoryUsage().heapUsed / 1024 / 1024, "MB");

    const statementRes = await axios.get(
      "http://localhost:3000/internal/statement?count=5000",
      {
        responseType: "stream",
        maxContentLength: Infinity,
        maxBodyLength: Infinity,
      },
    );

    let statementBytes = 0;
    statementRes.data.on('data', chunk => { statementBytes += chunk.length; });
    await pipeStream(statementRes.data, out, req);
    
    console.log("[MEMORY] after statement", process.memoryUsage().heapUsed / 1024 / 1024, "MB");
    console.log("[STREAMED] statement MB", (statementBytes / 1024 / 1024).toFixed(2));

    out.write(',"analytics":');

   
    console.log("[MEMORY] before analytics", process.memoryUsage().heapUsed / 1024 / 1024, "MB");
    const analyticsRes = await axios.get(
      "http://localhost:3000/internal/analytics?count=5000",
      {
        responseType: "stream",
        maxContentLength: Infinity,
        maxBodyLength: Infinity,
      },
    );
    let analyticsBytes = 0;
    analyticsRes.data.on('data', chunk => { analyticsBytes += chunk.length; });
    await pipeStream(analyticsRes.data, out, req);
   
    console.log("[MEMORY] after analytics", process.memoryUsage().heapUsed / 1024 / 1024, "MB");
    console.log("[STREAMED] analytics MB", (analyticsBytes / 1024 / 1024).toFixed(2));

    out.write(',"document":');

   
    console.log("[MEMORY] before document", process.memoryUsage().heapUsed / 1024 / 1024, "MB");
   
    out.write('{"filename":"statement.pdf","sizeMB":750,"data":"');
    const documentRes = await axios.get(
      "http://localhost:3000/internal/document?mb=750",
      {
        responseType: "stream",
        maxContentLength: Infinity,
        maxBodyLength: Infinity,
      },
    );
    let documentBytes = 0;
   
    await new Promise((resolve, reject) => {
      documentRes.data.on('data', (chunk) => {
        documentBytes += chunk.length;
        out.write(chunk.toString('base64'));
      });
      documentRes.data.on('end', resolve);
      documentRes.data.on('error', reject);
      req.on('close', () => {
        documentRes.data.destroy();
        reject(new Error('Client disconnected'));
      });
    });
    out.write('"}');
    
    console.log("[MEMORY] after document", process.memoryUsage().heapUsed / 1024 / 1024, "MB");
    console.log("[STREAMED] document MB", (documentBytes / 1024 / 1024).toFixed(2));

    out.write("}");
    out.end();
  } catch (err) {
    if (err.message === "Client disconnected") {
      console.log("[INFO] Client disconnected, stopped aggregation");
      return;
    }

    console.error("Streaming aggregation failed:", err);

    if (!res.headersSent) {
      res.status(500).json({ error: "Aggregation failed" });
    } else {
      res.destroy();
    }
  }
});

module.exports = router;

