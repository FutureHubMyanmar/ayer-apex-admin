const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const root = path.join(__dirname, "..");
const modules = path.join(root, "node_modules");
const destination = path.join(root, "build", "desktop-database");
const postgresHome = process.env.DESKTOP_POSTGRES_HOME ||
  path.join(process.env.ProgramFiles, "PostgreSQL", "18");

function copy(from, to) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.cpSync(from, to, { recursive: true });
}

const postgresBin = path.join(postgresHome, "bin");
const corePrograms = ["initdb.exe", "pg_ctl.exe", "postgres.exe"];
if (!corePrograms.every((file) => fs.existsSync(path.join(postgresBin, file)))) {
  throw new Error(`PostgreSQL binaries were not found in ${postgresBin}. Set DESKTOP_POSTGRES_HOME to a PostgreSQL 18 x64 binary distribution.`);
}

const postgresDestination = path.join(destination, "postgres");
const dlls = fs.readdirSync(postgresBin).filter((file) => /\.dll$/i.test(file) && !/^(wx|test)/i.test(file));
for (const file of [...corePrograms, ...dlls]) {
  copy(path.join(postgresBin, file), path.join(postgresDestination, "bin", file));
}
for (const directory of ["share", "lib"]) {
  copy(path.join(postgresHome, directory), path.join(postgresDestination, directory));
}
for (const file of ["server_license.txt", "commandlinetools_3rd_party_licenses.txt"]) {
  if (fs.existsSync(path.join(postgresHome, file))) {
    copy(path.join(postgresHome, file), path.join(postgresDestination, file));
  }
}
const vcRedist = process.env.DESKTOP_VC_REDIST || path.join(postgresHome, "installer", "vcredist_x64.exe");
copy(vcRedist, path.join(postgresDestination, "vcredist_x64.exe"));

for (const file of ["schema.prisma", "migrations"]) {
  copy(path.join(root, "prisma", file), path.join(destination, "prisma", file));
}
for (const file of ["build/index.js", "build/prisma_schema_build_bg.wasm", "package.json", "LICENSE"]) {
  copy(path.join(modules, "prisma", file), path.join(destination, "node_modules", "prisma", file));
}
for (const name of ["debug", "engines", "engines-version", "fetch-engine", "get-platform"]) {
  const from = path.join(modules, "@prisma", name);
  const to = path.join(destination, "node_modules", "@prisma", name);
  for (const file of [name === "engines-version" ? "index.js" : "dist", "package.json", "LICENSE"]) {
    copy(path.join(from, file), path.join(to, file));
  }
}
copy(path.join(modules, "@prisma", "engines", "schema-engine-windows.exe"), path.join(destination, "schema-engine-windows.exe"));

// The seed runs alongside the standalone server so both use the same generated client.
const standalone = path.join(root, ".next", "standalone");
const desktopSeed = 'process.env.SEED_DESKTOP_TOWERS = "1";\n' +
  fs.readFileSync(path.join(root, "prisma", "seed.ts"), "utf8");
const seed = ts.transpileModule(desktopSeed, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
});
fs.writeFileSync(path.join(standalone, "desktop-seed.cjs"), seed.outputText);
for (const name of ["bcryptjs", "dayjs"]) {
  copy(path.join(modules, name), path.join(standalone, "node_modules", name));
}

console.log("[copy-desktop-database] staged PostgreSQL, Prisma migrations and the reference seed");
