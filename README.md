# Large JSON Aggregation – Failure Reproduction README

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

### Streaming‑Based Aggregation (Reproduction With Partial Mitigation)

To avoid full buffering and JSON.stringify failures, a stream‑based aggregation approach was implemented.

## High‑Level Idea

Stream each internal API sequentially into the response

Avoid buffering the full payload in memory

Observe memory usage before and after each streamed section

Still intentionally include large base64 document streaming to reproduce client‑side and transport‑level limits

## Aggregation Flow

Stream statement JSON directly to the client

Stream analytics JSON

Stream document metadata + base64 PDF data

## Streaming Aggregator Implementation

A stream‑based aggregation approach was implemented using pipeStream to forward data from internal APIs directly to the client without fully buffering responses in memory.

**Screenshot**
![streamed all data](./image.png)

## Issue with this problem

if header is application/json then client have to buffer whole json and then parse it which basically invalidate our stream logic because size of json is large and we have to stream it but if client buffer it will overload and our UI became unresponsive.

## Final Solution

![Create a download url](./final.png)

For final solution we will provide the document metadata (download url) in the json and streamed it with application/pdf from the internal api which can be handled with iframe on the frontend. application/pdf stream the document as binary and client will directly load it on the disk.


![Frontend](./ui.png)

## MySQL database (to store api_logs)

Designed a schema which has three tables (api_logs, req_logs, res_logs)

api_logs table will act as a parent table which provide reference to both the table. It can be act as summary table also which will store the summary of request and responses.

req_logs table will store all logs of request like url, method, header, etc.

res_logs table will store all the response payload and error that get created while responding of the requests.

![schema](./dbDesign.png)

Logs of request

![logs](./req_logs.png)

Logs of responses

![logs](./res_logs.png)



