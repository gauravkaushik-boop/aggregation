# Backend Service Aggregation – Investigation Report

## Overview

This document captures the **investigation phase** of a backend aggregation service that combines responses from three internal APIs:

1. **Statement API** – returns transaction-level data
2. **Analytics API** – returns derived insights
3. **Document API** – returns a PDF document

The aggregation service exposes a public API:

```
GET /aa/aggregated-response
```

which fetches data from all three internal APIs and returns a **single aggregated response**.

The purpose of this README is **not to propose solutions**, but to **document all observed failures**, their **root causes**, and **why the system behaves unpredictably under scale**.

---

## System Under Test

### Architecture (during investigation)

```
Client
  ↓
Aggregation Service (Node.js + Express)
  ├── /internal/statement
  ├── /internal/analytics
  └── /internal/document (PDF → Base64 → JSON)
```

The aggregated response embeds:

* Large transaction arrays
* Analytics data
* Base64-encoded PDF document inside JSON

---

## Experiments Performed

The system was tested under increasing payload sizes and with different clients:

* curl
* Postman
* Axios (Node.js)
* Browser

Document size and transaction count were progressively increased to observe system behavior.

---

## Observed Failures

This section documents **all additional failures observed during extended testing**, including tooling errors, protocol errors, runtime crashes, and heap exhaustion. Each failure is real, reproducible, and captured during experimentation.

### 1. Postman Failure – Maximum Response Size Reached

**Observed Error:**

```
Error: Maximum response size reached
```

**Additional Postman Errors Observed:**

```
Error: Invalid protocol: post http:
Could not send request
```

**When it happens:**

* Very large responses
* Incorrect or malformed URLs under stress
* Postman attempting to pre-validate or buffer large payloads

**Why it happens:**

* Postman aggressively buffers responses in memory
* It performs validation, rendering, and inspection
* It enforces internal safety limits to avoid UI or system crashes

**Key Insight:**

> Postman is not a streaming client and is unsuitable for validating very large API responses.

**Observed Error:**

```
Error: Maximum response size reached
```

**When it happens:**

* Aggregated response ~50–70 MB

**Why it happens:**

* Postman buffers the entire response in memory
* It enforces a client-side safety limit to avoid crashing
* JSON parsing and rendering further increase memory usage

**Key Insight:**

> Postman fails early due to client-side buffering limits, even when the server successfully sends data.

---

### 2. Axios Failure – Maximum Content Length

**Observed Error:**

```
Error: maximum response size reached
```

**When it happens:**

* Default Axios configuration
* Responses > ~10 MB

**Why it happens:**

* Axios buffers the full response in memory
* It enforces `maxContentLength` and `maxBodyLength` limits by default

**Key Insight:**

> Axios failure is deterministic and library-enforced, independent of server health.

---

### 3. curl Success – Misleading Signal

**Observed Behavior:**

* curl successfully downloads 60–100+ MB responses

**Why it behaves differently:**

* curl streams data directly to disk
* No JSON parsing
* No in-memory buffering

**Key Insight:**

> curl success does **not** imply the API is safe for production clients.

---

### 4. Browser Failure – Hang or Crash

**Observed Behavior:**

* Tab freezes
* Browser becomes unresponsive
* Sometimes crashes

**Why it happens:**

* Browser buffers response
* `JSON.parse()` happens in-memory
* Rendering and DevTools inspection amplify memory usage

---

### 5. Server-Side Failure – V8 String Length Limit

**Observed Error:**

```
Cannot create a string longer than 0x1fffffe8 characters
```

**When it happens:**

* Large document sizes (300–400 MB binary)
* During `Buffer.toString("base64")`

**Why it happens:**

* V8 enforces a hard maximum string length (~512 million characters)
* Base64 expansion + UTF-16 encoding quickly exceeds this limit
* This limit is **not configurable**

**Key Insight:**

> The process fails deterministically inside the JavaScript runtime, regardless of available heap or client behavior.

**Observed Error:**

```
Cannot create a string longer than 0x1fffffe8 characters
```

**When it happens:**

* Very large PDF sizes
* During `Buffer.toString("base64")`

**Why it happens:**

* V8 has a **hard maximum string length** (~512 million characters)
* This limit is non-configurable

**Key Insight:**

> JavaScript cannot represent arbitrarily large Base64 strings, regardless of available memory.

---

### 6. Server-Side Failure – Heap Out of Memory (OOM)

**Observed Error:**

```
FATAL ERROR: Ineffective mark-compacts near heap limit
Allocation failed - JavaScript heap out of memory
```

**Observed GC Logs:**

```
Scavenge ... allocation failure
```

**When it happens:**

* Large document sizes (~300–400 MB)
* Even with transaction data disabled

**Why it happens:**

* Multiple in-memory copies are created:

  * Binary buffer
  * Base64 string
  * UTF-16 JS string
  * JSON serialization copy
* Garbage collector cannot reclaim memory fast enough

**Key Insight:**

> The server crashes **before the response is sent**, making the failure unrecoverable.

**Observed Error:**

```
FATAL ERROR: Ineffective mark-compacts near heap limit
Allocation failed - JavaScript heap out of memory
```

**GC Logs:**

```
Scavenge ... allocation failure
```

**When it happens:**

* Large PDF sizes (~300–350 MB)
* Even without transaction data

**Why it happens:**

* Base64 encoding inflates binary size by ~33%
* JavaScript strings use UTF-16 (2 bytes per character)
* JSON serialization creates multiple in-memory copies
* Garbage collector cannot reclaim memory fast enough

**Key Insight:**

> The server crashes **while constructing the response**, before sending anything to the client.

---

## Memory Amplification Analysis

A single large PDF triggers multiple copies in memory:

```
Binary PDF (350 MB)
→ Base64 (+33%) ≈ 466 MB
→ UTF-16 JS string ≈ 932 MB
→ JSON.stringify copy ≈ 932 MB
→ Express / socket buffers
```

**Peak memory usage:** > 2–3 GB

This exceeds Node.js default heap limits and leads to fatal crashes.

---

## Client-Dependent Behavior Matrix

| Client             | Behavior                                          |
| ------------------ | ------------------------------------------------- |
| Postman            | Fails early (response size / protocol validation) |
| Axios              | Fails at ~10 MB (default limits)                  |
| Browser            | Freezes or crashes                                |
| Mobile apps        | Guaranteed crash (low memory)                     |
| curl               | Streams successfully                              |
| Backend-to-backend | Often fails under load                            |

**Conclusion:**

> The same API behaves differently depending on the consumer, proving the response contract is unsafe.

| Client             | Behavior                          |
| ------------------ | --------------------------------- |
| Postman            | Fails early (response size limit) |
| Axios              | Fails at ~10 MB (default limits)  |
| Browser            | Freezes or crashes                |
| Mobile apps        | Crashes due to low memory         |
| curl               | Streams successfully              |
| Backend-to-backend | Often fails under load            |

**Conclusion:**

> API behavior is **client-dependent** and therefore unreliable.

---

## Key Investigation Conclusions

1. There is **no single crash size**. Failures depend on:

   * Client implementation
   * Available memory
   * Garbage collection timing
   * Network speed
   * Concurrency

2. Increasing limits (heap size, Axios limits) only **delays failure**.

3. Some limits are **absolute**:

   * V8 string length
   * JSON serialization behavior

4. The server can crash **during response construction**, not just delivery.

5. curl success is **misleading** and does not represent production safety.

---

## Additional Insight: Where the Limits Exist

| Layer                | Approx Limit  | Configurable |
| -------------------- | ------------- | ------------ |
| V8 string length     | ~512 MB chars | No           |
| Node.js heap         | ~1.5–2 GB     | Yes          |
| Express `res.json()` | None          | N/A          |
| Axios                | ~10 MB        | Yes          |
| Browser              | ~10–20 MB     | No           |
| Mobile               | ~2–10 MB      | No           |
| Proxy / LB           | ~1–100 MB     | Sometimes    |

**Important:**

> V8 string limit is the first absolute wall hit in this architecture.

1. There is **no single crash size** – failures depend on:

   * Client type
   * Memory availability
   * GC timing
   * Network speed
   * Concurrency

2. Increasing memory or client limits only **delays failure**.

3. Failures occur at multiple layers:

   * Client libraries
   * JavaScript runtime
   * Node.js heap
   * Proxies / tooling

4. The system can crash **before sending a response**, making retries impossible.

---

## Final Statement (Investigation Phase)

> Aggregating large transaction datasets and Base64-encoded documents into a single JSON response leads to unpredictable behavior, client-specific failures, runtime limits, and server-side crashes. These failures are inherent to the architecture and occur even under ideal local conditions.

---

**Note:**
This README intentionally documents **only the investigation and failures**. No remediation or solution is included at this stage.
