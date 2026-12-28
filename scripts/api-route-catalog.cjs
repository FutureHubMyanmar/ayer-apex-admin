const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const { describeHandler } = require("./api-route-contracts.cjs");

const httpMethods = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"];

// Read the public exports without loading any route handlers or their dependencies.
function scanApiRoutes(root) {
  const routes = [];
  const files = [];
  const directories = [];
  function visit(directory, url) {
    directories.push(directory);
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory() && !entry.name.startsWith("_")) {
        visit(file, /^\(.*\)$/.test(entry.name) ? url : url + "/" + entry.name);
      } else if (entry.isFile() && /^route\.[jt]sx?$/.test(entry.name)) {
        files.push(file);
        routes.push({ path: url, file });
      }
    }
  }
  visit(root, "/api");
  const configFile = ts.findConfigFile(root, ts.sys.fileExists);
  const config = ts.readConfigFile(configFile, ts.sys.readFile).config;
  const options = ts.convertCompilerOptionsFromJson(config.compilerOptions, path.dirname(path.resolve(configFile))).options;
  const program = ts.createProgram(files, options);
  const checker = program.getTypeChecker();
  const catalog = routes.map(({ path: url, file }) => {
    const source = program.getSourceFile(file);
    const exports = checker.getExportsOfModule(checker.getSymbolAtLocation(source));
    const methods = httpMethods.filter(method => exports.some(symbol => symbol.name === method));
    if (!methods.length) throw new Error("No HTTP method found in " + file);
    const details = Object.fromEntries(methods.map(method => [method, describeHandler(checker, source, method)]));
    return { path: url, platform: /^\/api\/mobile(?:\/|$)/.test(url) ? "Mobile" : "Web", methods, details };
  });
  const dependencies = program.getSourceFiles().filter(file => !program.isSourceFileFromExternalLibrary(file)).map(file => path.resolve(file.fileName));
  return { routes: catalog.sort((a, b) => a.path.localeCompare(b.path)), files: dependencies.concat(path.resolve(configFile)), directories };
}

module.exports = { scanApiRoutes };
