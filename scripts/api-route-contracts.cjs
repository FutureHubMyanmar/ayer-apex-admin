const ts = require("typescript");

function member(object, key) {
  return object && ts.isObjectLiteralExpression(object)
    ? object.properties.find(p => p.name?.text?.toLowerCase() === key.toLowerCase())?.initializer
    : undefined;
}

// Only publish field names and type shapes. Literal credentials, example values and handler source stay out of the catalog.
function shape(checker, type, location, depth = 0) {
  const f = ts.TypeFlags;
  if (type.flags & f.StringLike) return "string";
  if (type.flags & f.NumberLike) return "number";
  if (type.flags & f.BooleanLike) return "boolean";
  if (type.flags & f.Null) return "null";
  if (type.flags & f.Undefined) return "undefined";
  if (type.flags & (f.Any | f.Unknown)) return "dynamic";
  if (type.isUnion()) {
    const variants = [...new Set(type.types.filter(t => !(t.flags & f.Undefined)).map(t => shape(checker, t, location, depth)))];
    return variants.join(" | ") || "undefined";
  }
  if (type.symbol?.name === "Date") return "string (date-time)";
  if (checker.isArrayType(type)) {
    const item = checker.getIndexTypeOfType(type, ts.IndexKind.Number);
    return depth >= 2 || !item ? "array" : "Array<" + shape(checker, item, location, depth + 1) + ">";
  }
  if (depth >= 2) return "object";
  const props = type.getProperties().filter(p => !(p.flags & ts.SymbolFlags.Method));
  if (!props.length) return "object";
  const lines = props.slice(0, 32).map(p => {
    const field = checker.getTypeOfSymbolAtLocation(p, location);
    return p.name + (p.flags & ts.SymbolFlags.Optional ? "?" : "") + ": " + shape(checker, field, location, depth + 1);
  });
  if (props.length > 32) lines.push("…");
  return "{ " + lines.join(", ") + " }";
}

function exampleString(field) {
  if (/password|secret|token|api.?key/i.test(field)) return "<example-" + field + ">";
  if (/email/i.test(field)) return "user@example.com";
  if (/phone/i.test(field)) return "+959000000000";
  if (/url$/i.test(field)) return "https://example.com/resource";
  if (/id$/i.test(field)) return "example-id";
  return "example";
}

// Derive JSON values from types, never from stored records or credentials.
function sampleValue(checker, type, location, field = "", depth = 0) {
  const f = ts.TypeFlags;
  if (type.flags & f.StringLike) return exampleString(field);
  if (type.flags & f.NumberLike) return 1;
  if (type.flags & f.BooleanLike) return type.intrinsicName !== "false";
  if (type.isUnion()) {
    const variant = type.types.find(t => !(t.flags & (f.Undefined | f.Null)));
    return variant ? sampleValue(checker, variant, location, field, depth) : null;
  }
  if (!(type.flags & f.Object)) return null;
  if (type.symbol?.name === "Date") return "2026-01-01T00:00:00.000Z";
  if (checker.isArrayType(type)) {
    const item = checker.getIndexTypeOfType(type, ts.IndexKind.Number);
    return item && depth < 3 ? [sampleValue(checker, item, location, field, depth + 1)] : [];
  }
  if (depth >= 3) return {};
  return Object.fromEntries(type.getProperties().filter(p => !(p.flags & ts.SymbolFlags.Method)).slice(0, 32)
    .map(p => [p.name, sampleValue(checker, checker.getTypeOfSymbolAtLocation(p, location), location, p.name, depth + 1)]));
}

function describeHandler(checker, source, method) {
  const types = new Set(), query = new Set(), headers = new Set(), fields = new Set(), schemas = new Set();
  const responses = new Map(), visited = new Set(), inputs = new Set();
  const samples = new Set();
  const addResponse = (status, format, schema, sample) => {
    const response = { status, format, schema, sample };
    responses.set(JSON.stringify(response), response);
  };
  const symbol = checker.getExportsOfModule(checker.getSymbolAtLocation(source)).find(s => s.name === method);
  function resolve(symbol) {
    if (symbol?.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol);
    return symbol?.valueDeclaration;
  }
  function inspectDeclaration(decl) {
    if (!decl || visited.has(decl) || decl.getSourceFile().isDeclarationFile) return;
    visited.add(decl);
    if (ts.isVariableDeclaration(decl) && decl.initializer && ts.isIdentifier(decl.initializer)) {
      inspectDeclaration(resolve(checker.getSymbolAtLocation(decl.initializer)));
    } else {
      visit(decl);
    }
  }
  function visit(node) {
    if (ts.isVariableDeclaration(node) && node.initializer && /^await\s+[\w$]+\.json\(\)/.test(node.initializer.getText())) {
      if (ts.isIdentifier(node.name)) inputs.add(checker.getSymbolAtLocation(node.name));
      if (ts.isObjectBindingPattern(node.name)) {
        for (const binding of node.name.elements) fields.add((binding.propertyName ?? binding.name).getText());
      }
    }
    if (ts.isPropertyAccessExpression(node) && ts.isIdentifier(node.expression) && inputs.has(checker.getSymbolAtLocation(node.expression))) fields.add(node.name.text);
    if (ts.isCallExpression(node)) {
      const call = node.expression;
      if (ts.isPropertyAccessExpression(call)) {
        const methodName = call.name.text;
        const owner = call.expression.getText();
        if (["json", "formData", "text", "arrayBuffer"].includes(methodName) && !node.arguments.length &&
            ["Request", "NextRequest"].includes(checker.getTypeAtLocation(call.expression).symbol?.name)) {
          types.add({ json: "application/json", formData: "multipart/form-data", text: "text", arrayBuffer: "binary" }[methodName]);
        }
        if (["get", "getAll", "has"].includes(methodName) && node.arguments[0] && ts.isStringLiteral(node.arguments[0])) {
          const container = checker.getTypeAtLocation(call.expression).symbol?.name;
          const target = { URLSearchParams: query, Headers: headers, FormData: fields }[container];
          if (target) target.add(node.arguments[0].text);
        }
        if (["parse", "safeParse"].includes(methodName)) {
          const schema = checker.getTypeAtLocation(call.expression).getProperty("_input");
          if (schema && node.arguments[0] && /(?:\.json\(|\b(?:body|input|form|payload|raw)\b)/i.test(node.arguments[0].getText())) {
            const type = checker.getTypeOfSymbolAtLocation(schema, call.expression);
            schemas.add(shape(checker, type, call.expression));
            samples.add(JSON.stringify(sampleValue(checker, type, call.expression), null, 2));
          }
        }
        if (methodName === "json" && ["NextResponse", "Response"].includes(owner) && node.arguments[0]) {
          const payload = node.arguments[0];
          const type = checker.getTypeAtLocation(payload);
          response(node, "application/json", shape(checker, type, payload), JSON.stringify(sampleValue(checker, type, payload), null, 2));
        }
      } else if (ts.isIdentifier(call)) {
        const decl = resolve(checker.getSymbolAtLocation(call));
        if (call.text === "requireSession") headers.add("Cookie (session)");
        if (call.text === "requireResident" || call.text === "requireStaff") headers.add("Authorization: Bearer <token>");
        if (call.text === "NextAuth") {
          if (method === "POST") types.add("Action-specific authentication payload");
          addResponse("Dynamic", "Authentication action", "JSON, HTML or redirect, depending on the auth action");
        }
        if (decl && ts.isFunctionDeclaration(decl) && !decl.getSourceFile().isDeclarationFile) {
          const result = checker.getAwaitedType(checker.getTypeAtLocation(node));
          const returnsResponse = (result?.isUnion() ? result.types : [result]).some(t => ["Response", "NextResponse"].includes(t?.symbol?.name));
          const readsQuery = decl.parameters.some(p => p.type?.getText() === "URLSearchParams");
          if (decl.getSourceFile() === source || returnsResponse || readsQuery) inspectDeclaration(decl);
        }
      }
    }
    if (ts.isNewExpression(node)) {
      const name = node.expression.getText();
      if (["Response", "NextResponse"].includes(name)) {
        const body = node.arguments?.[0];
        const content = member(member(node.arguments?.[1], "headers"), "content-type");
        const format = !body || body.kind === ts.SyntaxKind.NullKeyword ? "No body" :
          content && ts.isStringLiteral(content) ? content.text : "Response body";
        const serialized = body && ts.isIdentifier(body) ? resolve(checker.getSymbolAtLocation(body))?.initializer : body;
        const payload = serialized && ts.isCallExpression(serialized) && serialized.expression.getText() === "JSON.stringify"
          ? serialized.arguments[0] : undefined;
        if (format.startsWith("application/json") && payload) {
          const type = checker.getTypeAtLocation(payload);
          response(node, format, shape(checker, type, payload), JSON.stringify(sampleValue(checker, type, payload), null, 2));
        } else response(node, format, "");
      }
      if (name === "HttpError" && node.arguments?.[0] && ts.isNumericLiteral(node.arguments[0])) {
        addResponse(node.arguments[0].text, "application/json", "{ error: string, details?: dynamic }", JSON.stringify({ error: "Example error message" }, null, 2));
      }
    }
    ts.forEachChild(node, visit);
  }
  function response(node, format, schema, sample) {
    const init = node.arguments?.[1];
    const status = member(init, "status");
    const unresolved = init && (!ts.isObjectLiteralExpression(init) || init.properties.some(ts.isSpreadAssignment));
    const options = status && ts.isConditionalExpression(status) ? [status.whenTrue, status.whenFalse] : [status];
    for (const option of options) addResponse(!option && !unresolved ? "200" : option && ts.isNumericLiteral(option) ? option.text : "Dynamic", format, schema, sample);
  }
  inspectDeclaration(resolve(symbol));
  if (types.has("application/json") && !samples.size) {
    samples.add(JSON.stringify(Object.fromEntries([...fields].map(name => [name, exampleString(name)])), null, 2));
  }
  return { types: [...types], query: [...query], headers: [...headers], fields: schemas.size && !types.has("multipart/form-data") ? [] : [...fields],
    samples: types.has("application/json") ? [...samples] : [],
    schemas: [...schemas], responses: [...responses.values()].sort((a, b) => a.status.localeCompare(b.status)) };
}

module.exports = { describeHandler };
