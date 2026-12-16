import { build } from "esbuild";
import { mkdir, readFile, writeFile, copyFile } from "node:fs/promises";

const out = "artifacts/MAX-Residence";
await mkdir(out, { recursive: true });
const model = "max-residence-towers-plan.glb";
const bytes = await readFile("public/condo/" + model);
const doc = JSON.parse(bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)));
const units = doc.nodes.flatMap(n => n.extras?.unitNumber ? [n.extras.unitNumber] : []);
if (units.length !== 434 || new Set(units).size !== units.length) throw Error("Unexpected MAX unit register");
const bundle = await build({
  entryPoints: ["scripts/max-viewer.mjs"], bundle: true, write: false, minify: true,
  define: { MAX_GLB: JSON.stringify(bytes.toString("base64")) },
});
for (const name of ["Unit07", "Unit11", "Penthouse-417d46dd"]) {
  await copyFile("public/floor-plans/" + name + ".html", out + "/" + name + ".html");
}
await copyFile("public/condo/" + model, out + "/" + model);
await copyFile("public/exteriors/residence-dusk.webp", out + "/dusk.webp");
const html = await readFile("scripts/max-viewer.html", "utf8");
await writeFile(out + "/MAX Residence.html", html.replace("<!-- bundle -->", () =>
  "<script>" + bundle.outputFiles[0].text.replaceAll("</script", "<\\/script") + "</script>"));
console.log("Ready: " + out + "/MAX Residence.html");
