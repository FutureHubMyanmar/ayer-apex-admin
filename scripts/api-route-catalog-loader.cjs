const { resolve } = require("node:path");
const { scanApiRoutes } = require("./api-route-catalog.cjs");

// Turbopack does not run Webpack's DefinePlugin. Embed the same server-only data.
module.exports = function apiRouteCatalogLoader() {
  const { routes, files, directories } = scanApiRoutes(resolve(this.rootContext, "src/app/api"));
  for (const file of files) this.addDependency(file);
  for (const directory of directories) this.addContextDependency(directory);
  return `export default ${JSON.stringify(routes)};`;
};
