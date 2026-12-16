import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { createResidenceExterior } from "../src/components/three/residence-exterior";
import { floorDividerGeometry, floorDividerSlab } from "../src/components/three/template";
import { readModelTowers } from "../src/components/three/model-layout";
import { residencePlan } from "../src/components/three/residence-plan";

const $ = id => document.getElementById(id);
const tower = $("tower"), level = $("level"), unit = $("unit"), sample = $("sample");
const detail = $("detail"), dialog = document.querySelector("dialog"), frame = document.querySelector("iframe");
const camera = new T.PerspectiveCamera(37, 1, .2, 2000);
const world = new T.Scene();
const canvas = document.createElement("canvas");
document.body.prepend(canvas);
if (!canvas.getContext("webgl2", { alpha: true, antialias: true })) {
  detail.textContent = "Enable WebGL 2 to view MAX Residence.";
  throw Error(detail.textContent);
}
const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
const controls = new OrbitControls(camera, canvas);
controls.maxPolarAngle = Math.PI * .495;
controls.minDistance = 3;
controls.maxDistance = 800;
const sun = new T.DirectionalLight(0xffe3c6, 2);
sun.position.set(40, 75, 45);
world.add(sun, new T.HemisphereLight(0xfff6eb, 0xa6c4ee, 1.65));
const render = () => renderer.render(world, camera);
controls.addEventListener("change", render);

async function start() {
  const data = Uint8Array.from(atob(MAX_GLB), c => c.charCodeAt(0));
  const { scene } = await new GLTFLoader().parseAsync(data.buffer, "");
  const towers = readModelTowers(scene);
  if (towers.length !== 2) throw Error("Invalid tower hierarchy");
  const architecture = scene.children.slice();
  const floors = towers.flatMap(t => t.floors);
  const homes = floors.flatMap(f => f.units);
  const number = n => n.userData.unitNumber ?? n.userData.unitRef;
  const records = new Map(homes.filter(n => n.userData.unitNumber).map(n => [number(n), n.userData]));
  const overview = scene.clone(true);
  overview.updateMatrixWorld(true);
  const exterior = createResidenceExterior(overview);
  for (const t of readModelTowers(overview)) {
    for (const f of t.floors) {
      const slab = floorDividerSlab(f.node);
      if (!slab) continue;
      const geometry = floorDividerGeometry(slab.geometry, .72);
      if (geometry) slab.add(new T.Mesh(geometry, exterior.edge));
    }
  }
  world.add(scene, overview);
  for (let i = -3; i <= 26; i++) {
    level.add(new Option(i < 0 ? "Basement " + -i : i === 0 ? "Ground" : i === 26 ? "Roof" : "Level " + i, i));
  }
  let viewBounds = new T.Box3(), highlight, selected, top = false;
  function fit() {
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    const size = viewBounds.getSize(new T.Vector3());
    const target = viewBounds.getCenter(new T.Vector3());
    const direction = (top ? new T.Vector3(0,1,.0001) : level.value ?
      new T.Vector3(.12,1,.45) : new T.Vector3(.36,.24,1)).normalize();
    const right = direction.clone().cross(camera.up).normalize();
    const up = right.clone().cross(direction);
    const margin = innerWidth < 730 ? 1.55 : 1.24;
    let distance = 1;
    for (const x of [-1,1]) for (const y of [-1,1]) for (const z of [-1,1]) {
      const p = new T.Vector3(x,y,z).multiply(size).multiplyScalar(.5);
      const span = Math.max(Math.abs(p.dot(right))/camera.aspect, Math.abs(p.dot(up)));
      distance = Math.max(distance, p.dot(direction) + margin * span / Math.tan(camera.fov*Math.PI/360));
    }
    camera.position.copy(target).addScaledVector(direction, distance);
    controls.target.copy(target);
    controls.update();
    render();
  }
  function select(node) {
    if (highlight) {
      world.remove(highlight);
      highlight.geometry.dispose();
      highlight.material.dispose();
      highlight = null;
    }
    selected = node && records.get(number(node));
    unit.value = selected?.unitNumber ?? "";
    sample.hidden = !selected;
    if (selected) {
      highlight = new T.BoxHelper(node, 0xffae2c);
      world.add(highlight);
      detail.textContent = [selected.unitNumber, selected.architectLayout, selected.totalAreaM2 + " m²",
        Math.round(selected.totalAreaM2 * 10.76391).toLocaleString("en-US") + " ft²"].join("  ·  ");
    }
    render();
  }
  function update() {
    const full = !level.value && !tower.value;
    scene.visible = !full;
    overview.visible = full;
    overview.children.find(n => n.userData.belowGrade).visible = false;
    document.body.classList.toggle("plan", !full);
    viewBounds.makeEmpty();
    const floor = Number(level.value);
    const show = (node, visible) => {
      node.visible = visible;
      if (visible) viewBounds.expandByObject(node);
    };
    for (const n of architecture) {
      if (n.userData.tower) {
        n.visible = !tower.value || tower.value === n.userData.tower;
        for (const f of n.children) show(f, n.visible && (!level.value || (f.userData.level ?? 26) === floor));
      } else if (n.userData.belowGrade) {
        n.visible = floor < 0;
        for (const f of n.children) show(f, f.userData.level === floor);
      } else show(n, full || (!!level.value && floor === n.userData.level));
    }
    const available = homes.filter(n => (!tower.value || n.userData.tower === tower.value)
      && (level.value ? n.userData.level === floor : n.userData.unitNumber));
    unit.length = 1;
    for (const n of available) unit.add(new Option(number(n), number(n)));
    unit.hidden = !available.length;
    detail.textContent = (available.length ? available.length + " residences" : level.selectedOptions[0].text)
      + "   ·   Drag to orbit   /   Scroll to zoom";
    select(null);
    top = false;
    fit();
  }
  function focus(n) {
    tower.value = n.userData.tower;
    level.value = n.userData.level;
    update();
    select(n);
    viewBounds.setFromObject(n).expandByScalar(1);
    fit();
  }
  tower.onchange = () => { if (level.value && Number(level.value) < 4) level.value = ""; update(); };
  level.onchange = () => { if (+level.value < 4 && level.value) tower.value = ""; update(); };
  unit.onchange = () => {
    if (!unit.value) return update();
    focus(homes.find(n => number(n) === unit.value && (!level.value || +level.value === n.userData.level)));
  };
  $("reset").onclick = () => { level.value = tower.value = ""; update(); };
  $("top").onclick = () => { top = true; fit(); };
  window.onresize = fit;
  const ray = new T.Raycaster();
  let down;
  canvas.onpointerdown = e => { down = [e.clientX, e.clientY]; };
  canvas.onpointerup = e => {
    if (!down || Math.hypot(e.clientX-down[0], e.clientY-down[1]) > 5) return;
    ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1, 1-e.clientY/innerHeight*2), camera);
    const meshes = [];
    world.traverseVisible(n => { if (n.isMesh) meshes.push(n); });
    for (const hit of ray.intersectObjects(meshes, false)) {
      let n = hit.object;
      while (n && !number(n)) n = n.parent;
      if (!n) continue;
      focus(homes.find(h => number(h) === number(n) && h.userData.level === n.userData.level));
      break;
    }
  };
  sample.onclick = () => {
    const plan = residencePlan({ ...selected, type: selected.architectLayout });
    $("title").textContent = selected.unitNumber + " · Furnished sample";
    frame.src = plan ? "Unit" + plan.sample + ".html#Overview" : "Penthouse-417d46dd.html#Lower";
    dialog.showModal();
  };
  $("close").onclick = () => dialog.close();
  dialog.onclose = () => { frame.src = "about:blank"; };
  update();
}
start().catch(error => { detail.textContent = error.message; console.error(error); });
