# Large JSON Aggregation – Failure Reproduction README

## Overview

This repository intentionally demonstrates **failure modes when aggregating very large JSON responses** in a Node.js + Express backend and consuming them from different clients (curl, browser, React UI).

The goal of this phase is **not to solve** the problem, but to:

* reproduce real production‑like issues
* collect logs and screenshots
* understand where and why failures occur

---

## System Setup

### Backend

* Node.js + Express
* Three internal APIs:

  * `/internal/statement` – large transaction list
  * `/internal/analytics` – summary analytics
  * `/internal/document` – simulated PDF (base64 in JSON)
* One public API:

  * `/aa/aggregated-response`

The aggregation endpoint **buffers all internal responses fully in memory** and returns a single JSON payload via `res.json()`.

### Frontend

* React (Vite)
* UI allows changing:

  * statementCount
  * analyticsMonths
  * documentSizeMb
* Displays:

  * raw JSON
  * embedded PDF preview

### Clients Tested

* curl
* Browser (Chrome)
* React UI
* Postman

---

## Test Parameters & Observed Failures

### Test Case 1 – Moderate Payload

**Parameters**

* documentSizeMb = 100
* statementCount ≈ 100k

**Observed**

* Browser becomes unresponsive
* React UI freezes
* High memory usage on client

**Screenshot**
![Browser unresponsive at 100MB](./browser-freeze-100mb.png)

---

### Test Case 2 – Large Document Payload

**Parameters**

* documentSizeMb = 400
* statementCount ≈ 100k

**Observed**

* Backend throws:

  ```
  Error: Cannot create a string longer than 0x1fffffe8 characters
  ```
* Request fails with HTTP 500

**Screenshot**
![V8 string limit error at 400MB](./v8-string-limit-400mb.png)


---

### Test Case 3 – Very Large Statement Payload

**Parameters**

* statementCount = 1,000,000 (1000k)
* documentSizeMb = 50

**Observed**

* Browser tab becomes unresponsive
* React UI shows "Page Unresponsive" dialog

**Screenshot**
![Browser unresponsive at 100MB](./browser-unresponsive-100mb.png)

---

### Test Case 4 – Extreme Statement Payload

**Parameters**

* statementCount = 10,000,000 (10000k)
* documentSizeMb = 50

**Observed (Backend)**

* Immediate failure during `JSON.stringify`
* Error:

  ```
  RangeError: Invalid string length
  ```
* Heap usage spikes close to Node.js limit

**Screenshot**
![Invalid string length at 10M records](./invalid-string-length-10000k.png)

---

## Server‑Side Memory Observations

The aggregation endpoint logs heap and process memory at multiple stages:

* Before internal API calls
* After each internal API response
* Before `res.json()`
* On error

### Key Metrics Observed

| Metric   | Meaning              | Observation                   |
| -------- | -------------------- | ----------------------------- |
| heapUsed | JS objects in memory | Grows linearly with JSON size |
| external | Buffers / base64     | Spikes with PDF size          |
| rss      | Total process memory | Exceeds 2GB before crash      |

Example log excerpt:

```
[ERROR STATE]
{
  rssMB: 2406.69,
  heapTotalMB: 1899.18,
  heapUsedMB: 1808.87,
  externalMB: 3.47
}
```

---

## Client‑Side Behavior Comparison

| Client   | Behavior                                         |
| -------- | ------------------------------------------------ |
| curl     | Successfully downloads large responses           |
| Browser  | Freezes / crashes at ~100MB                      |
| React UI | Page unresponsive, render failure                |
| Postman  | Fails early with "Maximum response size reached" |

This demonstrates that **API behavior is highly client‑dependent**.

---

## Key Findings (No Solutions Yet)

* Aggregating large JSON payloads causes **full buffering in memory**
* Base64‑encoded binary data dramatically increases memory usage
* JavaScript has a **hard string length limit (~512MB)** enforced by V8
* Even when memory is available, serialization can fail
* Browser clients are far less tolerant than curl

---

## Why This Matches Production Issues

* Failures are **data‑dependent**, not deterministic
* Behavior varies across clients
* Errors appear intermittently depending on payload size, GC timing, and client

This explains why similar issues were observed only under high load or large document scenarios in production‑like environments.

---

## Purpose of This README

This document intentionally stops at **problem reproduction and analysis**.

➡️ **No remediation or optimizations are included at this stage.**

The next phase will propose production‑safe designs and trade‑offs.
