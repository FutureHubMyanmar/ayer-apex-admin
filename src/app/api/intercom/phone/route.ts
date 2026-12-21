// Old Admin tabs must release the line instead of registering the mobile extension.
export function POST() {
  return Response.json({ error: "The browser intercom has been retired." }, {
    status: 410, headers: { "Cache-Control": "no-store" },
  });
}
