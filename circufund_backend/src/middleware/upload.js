// Minimal multipart/form-data reader for POST /api/uploads (one field named "file").
// Express's built-in express.raw() collects the bytes; this file splits the parts,
// so no extra upload library is needed.

const express = require("express");
const { badRequest } = require("../utils/errors");

const MAX_BYTES = 5 * 1024 * 1024;

// Collect up to slightly more than 5 MB so the multipart framing fits around a 5 MB file.
const rawMultipart = express.raw({ type: "multipart/form-data", limit: MAX_BYTES + 64 * 1024 });

function parseHeaders(text) {
  const headers = {};
  text.split("\r\n").forEach((line) => {
    const i = line.indexOf(":");
    if (i > 0) headers[line.slice(0, i).trim().toLowerCase()] = line.slice(i + 1).trim();
  });
  return headers;
}

/** Return { fieldName: { filename, mimeType, data } | string } from a multipart body. */
function parseMultipart(req) {
  const type = req.headers["content-type"] || "";
  const match = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(type);
  if (!match || !Buffer.isBuffer(req.body)) throw badRequest("Send the file as multipart/form-data in a field named \"file\".", { file: "Choose a file." });
  const boundary = Buffer.from(`--${match[1] || match[2]}`);
  const body = req.body;
  const fields = {};

  let start = body.indexOf(boundary);
  while (start !== -1) {
    const headerStart = start + boundary.length + 2; // skip CRLF after the boundary
    if (body.slice(start + boundary.length, start + boundary.length + 2).toString() === "--") break; // closing boundary
    const headerEnd = body.indexOf("\r\n\r\n", headerStart);
    if (headerEnd === -1) break;
    const next = body.indexOf(boundary, headerEnd);
    if (next === -1) break;
    const headers = parseHeaders(body.slice(headerStart, headerEnd).toString("utf8"));
    const data = body.slice(headerEnd + 4, next - 2); // drop CRLF before the next boundary
    const disposition = headers["content-disposition"] || "";
    const name = (/name="([^"]*)"/i.exec(disposition) || [])[1];
    const filename = (/filename="([^"]*)"/i.exec(disposition) || [])[1];
    if (name) {
      fields[name] = filename !== undefined
        ? { filename, mimeType: headers["content-type"] || "application/octet-stream", data }
        : data.toString("utf8");
    }
    start = next;
  }
  return fields;
}

module.exports = { MAX_BYTES, rawMultipart, parseMultipart };
