import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QRCodeSVG } from "qrcode.react";
import { VisitorPassQrCode } from "../src/components/visitor/visitor-pass-qr-code";

function qrPaths(markup: string) {
  return Array.from(markup.matchAll(/<path\b[^>]*\bd="([^"]+)"/g), (match) => match[1]);
}

test("registration and detail sizes produce the same QR pattern for a pass code", () => {
  const registration = renderToStaticMarkup(createElement(VisitorPassQrCode, { code: "VP-002", size: 176, label: "Registration QR" }));
  const detail = renderToStaticMarkup(createElement(VisitorPassQrCode, { code: "VP-002", size: 196, label: "Detail QR" }));
  const registrationPaths = qrPaths(registration);
  assert.ok(registrationPaths.length > 0);
  assert.deepEqual(registrationPaths, qrPaths(detail));
});

test("the QR encodes the pass code used by lookup, not a serialized pass record", () => {
  const actual = renderToStaticMarkup(createElement(VisitorPassQrCode, { code: "VP-002", size: 176, label: "Pass QR" }));
  const codeOnly = renderToStaticMarkup(createElement(QRCodeSVG, { value: "VP-002", level: "L", boostLevel: true, marginSize: 0 }));
  const record = renderToStaticMarkup(createElement(QRCodeSVG, { value: JSON.stringify({ id: "pass-id", code: "VP-002", status: "Active" }) }));
  assert.deepEqual(qrPaths(actual), qrPaths(codeOnly));
  assert.notDeepEqual(qrPaths(actual), qrPaths(record));
});
