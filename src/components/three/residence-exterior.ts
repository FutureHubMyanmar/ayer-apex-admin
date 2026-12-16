import * as THREE from "three";
import { curtainWallSides } from "./template";

// The architectural GLB has a shared outer skin. Use each apartment's traced
// perimeter for the tinted panes so picking and filtering stay with that unit.
const vertexShader = `
  varying vec3 p;
  varying vec3 n;
  varying vec3 eye;
  varying float storey;
  void main() {
    p = position;
    n = normal;
    eye = -(modelViewMatrix * vec4(position, 1.)).xyz;
    storey = modelMatrix[3].y;
    gl_Position = projectionMatrix * vec4(-eye, 1.);
  }
`;

function glazing(tint: string | null, highlight: number, lobby = false) {
  return new THREE.ShaderMaterial({
    vertexShader,
    uniforms: {
      tint: { value: new THREE.Color(tint ?? "#415875") },
      tinted: { value: tint ? 1 : 0 },
      highlight: { value: highlight },
      lobby: { value: lobby ? 1 : 0 },
    },
    transparent: !!tint,
    side: THREE.FrontSide,
    fragmentShader: `
      varying vec3 p, n, eye;
      varying float storey;
      uniform vec3 tint;
      uniform float tinted, highlight, lobby;

      float hash(vec2 v) {
        vec3 q = fract(vec3(v.xyx) * vec3(.1031, .1030, .0973));
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
      }
      void main() {
        // Window bays and lit curtains follow the wall as the camera orbits.
        float u = (abs(n.x) > .5 ? p.z : p.x) / 1.85;
        float v = p.y / 3.05;
        vec2 bay = vec2(floor(u), floor(storey));
        float seed = hash(bay);
        float light = hash(vec2(floor(u*.5), bay.y));
        float frame = abs(fract(u) - .5);
        float w = clamp(fwidth(u), .012, .35);
        float mullion = smoothstep(.46-w*.45, .5+w*.45, frame);
        float curtain = smoothstep(.19, .27, abs(fract(u+seed*.36)-.5));
        float drape = .82 + .18*cos(40.*u);
        float lamp = smoothstep(.67-lobby*.45, .94-lobby*.3, light);
        float ceiling = smoothstep(.38, .88, v) * (1.-smoothstep(.86, 1., v));
        float lit = lamp * (.16 + .68*ceiling + .44*curtain*drape);
        float ray = abs(fract(u*.21 + normalize(eye).x*.7) - .52);
        float reflection = .17*exp(-ray*14.) + .05*cos(4.*u);
        float rail = exp(-abs(v-.34)*85.);
        float sky = smoothstep(-.28, .36, -normalize(eye).y + seed*.1);
        vec3 amber = vec3(1., .49, .16);
        vec3 glass = mix(vec3(.018,.025,.048),vec3(.24,.32,.49),sky);
        glass *= (.45 + .68*seed) * (.75 + .25*curtain*drape);
        glass = mix(glass, amber * lit, min(.95, lamp + lobby*.25));
        vec3 colour = mix(glass, tint * (.38 + .45*seed + .13*curtain*drape + .12*ceiling + reflection)
           + glass*.21 + lit*vec3(.27,.23,.09), tinted);
        colour *= mix(.34, 1., smoothstep(.0, .19, v)) * (1.-.62*smoothstep(.72,.99,v));
        colour += (1.-lobby) * vec3(.14,.13,.13)*rail;
        colour += amber * lobby * (.22+light) * (ceiling + .2) * (.24+.76*curtain);
        colour *= 1.-.5*abs(n.x);
        colour = mix(colour, vec3(.023,.017,.019), .76*mullion);
        colour += (.03+.17*lamp)*amber * smoothstep(.41,.48,frame);
        colour += vec3(.94,.73,.41)*.18 * exp(-abs(v-.89)*34.);
        colour += highlight == 2. ? vec3(.52,.31,.04) : vec3(.21)*highlight;
        gl_FragColor = vec4(colour, 1.-tinted*.11);
        #include <colorspace_fragment>
      }`,
  });
}

function slabLighting() {
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader: `
      varying vec3 p, n;
      void main() {
        float along = abs(n.x) > .5 ? p.z : p.x;
        float pool = pow(abs(cos(along*.52)), 8.);
        float strip = smoothstep(-.23, -.08, p.y);
        vec3 bronze = vec3(.16,.092,.06) + pool*vec3(.36,.19,.08);
        vec3 stone = mix(vec3(.26,.18,.13),vec3(.88,.83,.79),strip);
        vec3 colour = mix(bronze,stone,smoothstep(-.31,-.18,p.y));
        colour *= 1.-.52*abs(n.x);
        colour += vec3(.53,.32,.12)*exp(-abs(p.y+.11)*13.);
        gl_FragColor = vec4(colour, 1.);
        #include <colorspace_fragment>
      }`,
  });
}

export function createResidenceExterior(scene: THREE.Object3D) {
  const materials = new Set<THREE.Material>();
  const geometries = new Set<THREE.BufferGeometry>();
  const panes = new Map<string, THREE.ShaderMaterial>();
  function windows(tint: string | null, highlight = 0) {
    const key = tint + "/" + highlight;
    let material = panes.get(key);
    if (!material) {
      material = glazing(tint, highlight);
      materials.add(material);
      panes.set(key, material);
    }
    return material;
  }

  const bronze = new THREE.MeshStandardMaterial({ color: "#634b40", metalness: .56, roughness: .31 });
  const stone = new THREE.MeshStandardMaterial({ color: "#dcc6ae", roughness: .52 });
  const reflection = new THREE.MeshBasicMaterial({ color: "#9ab7df", transparent: true, opacity: .065, depthWrite: false });
  const lobby = glazing(null, 0, true);
  const terrace = new THREE.MeshStandardMaterial({ color: "#625048", roughness: .65 });
  const garden = new THREE.MeshStandardMaterial({ color: "#35431f", roughness: .95 });
  for (const material of [bronze, stone, reflection, lobby, terrace, garden]) materials.add(material);

  // Offices and roof service enclosures have no residential status.
  const architecturalGlass = glazing("#438c88", 0);
  architecturalGlass.transparent = false;
  materials.add(architecturalGlass);
  const upperOffices = new Set<THREE.Object3D>();
  const walls = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();
  for (const mesh of scene.getObjectsByProperty("isMesh", true) as THREE.Mesh[]) {
    if (Array.isArray(mesh.material)) continue;
    const name = mesh.material.name;
    if (name === "Parking and service floor") mesh.material = terrace;
    if (name === "Planted area") mesh.material = garden;
    if (name === "Interior partition" && mesh.parent?.userData.use === "Office") mesh.material = architecturalGlass;
    if (name === "Bronze aluminum") mesh.material = bronze;
    if (name === "Limestone architectural concrete") mesh.material = stone;
    if (name === "See-through exterior glazing") {
      const section = mesh.parent?.parent;
      const service = section?.userData.level === 24 && section.children.some(child => child.name.startsWith("Mechanical_service_floor"));
      mesh.material = mesh.matrixWorld.elements[13] < 12 ? lobby : service ? architecturalGlass : reflection;
      if (mesh.material === reflection) mesh.renderOrder = 1;
    }
    if (!mesh.name.startsWith("Unit_floor_and_slab_edge")) continue;
    let wall = walls.get(mesh.geometry);
    if (!wall) {
      const sides = curtainWallSides(mesh.geometry);
      if (!sides) continue;
      sides.computeBoundingBox();
      const { min, max } = sides.boundingBox!;
      const height = max.y - min.y;
      sides.translate(0, -min.y, 0);
      sides.scale(1, 3.04 / height, 1);
      wall = sides;
      walls.set(mesh.geometry, wall);
      geometries.add(wall);
    }
    const office = mesh.parent?.userData.use === "Office";
    if (office && [24, 25].includes(mesh.parent!.userData.level)) upperOffices.add(mesh.parent!);
    const glass = new THREE.Mesh(wall, office ? architecturalGlass : windows(null));
    glass.userData.residenceGlass = true;
    mesh.parent!.add(glass);
  }

  // The two office slabs step in at different places. Carry one curtain wall
  // around their outer corner, leaving the plan and the pickable homes intact.
  for (const office of upperOffices) {
    // Plan grid 337–468 by 197–450, converted to the GLB's local metres.
    const scale = 93.3 / 994;
    const x = (337 - 842) * scale - .13;
    const z = (197 - 565) * scale - .13;
    const width = 131 * scale + .13;
    const depth = 253 * scale + .13;
    const add = (w: number, h: number, d: number, cx: number, cy: number, cz: number, mat: THREE.Material) => {
      const geometry = new THREE.BoxGeometry(w, h, d).translate(cx, cy, cz);
      geometries.add(geometry);
      office.add(new THREE.Mesh(geometry, mat));
    };
    add(width, 3.12, .08, x + width/2, 1.58, z, architecturalGlass);
    add(.08, 3.12, depth, x, 1.58, z + depth/2, architecturalGlass);
    add(.22, 3.3, .22, x, 1.65, z, bronze);
    add(width + .32, .33, .48, x + width/2, -.02, z, stone);
    add(.48, .33, depth + .32, x, -.02, z + depth/2, stone);
  }

  const accents = addArchitecturalDetails(scene);
  return {
    windows,
    edge: slabLighting(),
    dispose() {
      accents.dispose();
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
    },
  };
}

// Coordinates are metres in the Max Residence plan, before scene centering.
// Batch the trims, fins and planters so the detail costs only two draw calls.
function addArchitecturalDetails(scene: THREE.Object3D) {
  type Detail = [number, number, number, number, number, number, string];
  const trims: Detail[] = [];
  const leaves: Detail[] = [];
  const gold = "#ffdc99", white = "#fff4d9", metal = "#453332";
  let seed = 42;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function plant(x: number, y: number, z: number, h: number) {
    trims.push([x, y+h*.4, z, .14, h*.8, .14, "#926039"]);
    for (let i=0; i<84; i++) {
      const a = i * 2.4;
      const r = random()*.45*h;
      leaves.push([x+r*Math.cos(a), y+h*(.69+random()*.39)-r*.21, z+r*Math.sin(a),
        h*.13, h*.14, h*.13, ["#394316","#151f0a","#665f1e","#23351a"][i%4]]);
    }
    trims.push([x, y+.14, z+.18, .33, .22, .32, gold]);
  }

  // Trees along the shared terrace frame the entry court between the wings.
  for (let i = 0; i < 12; i++) {
    plant(-18 + i*2, 9.08, 14 - random()*3, 2.1 + random()*2.8);
    plant(-17 + i*1.9, .12, 17 + random(), 2.3 + random()*1.6);
  }
  for (let i = 0; i < 9; i++) {
    plant(-41 + i*2.2, 76.58, 32 - random()*2, 2.2 + random()*1.6);
    plant(22 + i*2.2, 76.58, -32 + random()*2, 2.2 + random()*1.6);
  }

  // Bronze screen along the open podium and a cap over the office terrace.
  trims.push([18.8,10.65,34.6,25.2,3,.3,metal],
    [-32.1,76.45,11.8,24.2,.55,47.4,metal],
    [-32.1,76.67,11.8,24.3,.14,47.5,white],
    [-32.1,76.14,11.8,24.3,.12,47.5,gold]);
  for (let i=0; i<50; i++) {
    trims.push([6.5+i*.5,10.65,34.86,.2,2.9,.26,i%10===0 ? gold : "#966e48"]);
  }

  // Each tower's roof and entrance sit on different wings of the site.
  for (const side of [-1, 1]) {
    const x = side * 26.1;
    const z = side * 21;
    trims.push([x,83.15,z,43.6,.58,28.35,metal],
      [x,83.49,z,43.7,.17,28.45,white],
      [x,82.86,z,43.7,.14,28.45,gold]);
    for (let i=-20; i<=20; i+=4) {
      trims.push([x+i,82.68,z+side*13.73,.68,.21,.68,white]);
    }
    const front = side === 1 ? 26.5 : -32.1;
    const width = side === 1 ? 41.5 : 23.6;
    for (const y of [3,6,9,12.22]) {
      trims.push([front,y,35,width,.29,1.45,metal],
        [front,y+.16,35,width,.12,1.55,gold]);
    }
    for (const edge of [-1,1]) {
      const end = front+edge*(width/2-1.6);
      for (let i=-2; i<=2; i++) {
        trims.push([end+i*.58,5.94,35.5,.35,11.88,1.3,metal],
          [end+i*.58,5.94,36.17,.13,11.88,.1,i===0?gold:"#bb8652"]);
      }
      plant(end, .21, 38, 3.3);
      plant(end-edge*2.3, .21, 38.8, 2.2);
      plant(end, 12.42, 35.6, 2.45);
      plant(x+edge*18, 76.6, z+side*11, 2.3);
    }
    // Recessed lighting, colonnades and planted ledges along both entrances.
    trims.push([front,12.18,35.4,width,.47,2.45,metal],
      [front,12.36,35.4,width,.14,2.56,white]);
    for (let i = 1; i < width/2-1; i++) {
      const x = front - width/2 + 2*i;
      leaves.push([x,12.7,35.73,1.26,.5,.68,i%2 ? "#324319" : "#465123"]);
      if (i%4===0) plant(x,12.4,35.39, 1.9 + random());
      trims.push([x,11.75,36.14,.27,.14,.23,white]);
    }
    for (let i = -2; i <= 2; i++) {
      trims.push([front+i*2.5,3.93,39.4,.5,.18,.26,white]);
    }
    trims.push([front,4.38,37,14,.62,5.25,metal],
      [front,4.12,37,14.15,.13,5.35,white],
      [front,.08,37.8,16,.25,7.2,"#554749"]);
    for (const dx of [-6,6]) {
      trims.push([front+dx,2.1,38.6,.43,4.2,.43,"#b08d63"],
        [front+dx,2.1,38.84,.12,4.2,.12,white]);
    }
    for (let i=0;i<25;i++) {
      const dx = (width/2-8)*random()+8;
      leaves.push([front+(i%2?dx:-dx),.56,38.7+random(),1.2,.65,.86,"#415028"]);
    }
  }

  function batch(geometry: THREE.BufferGeometry, material: THREE.Material, items: Detail[]) {
    const mesh = new THREE.InstancedMesh(geometry, material, items.length);
    const matrix = new THREE.Matrix4();
    items.forEach(([x,y,z,w,h,d,color], i) => {
      mesh.setMatrixAt(i, matrix.makeScale(w,h,d).setPosition(x,y,z));
      mesh.setColorAt(i, new THREE.Color(color));
    });
    mesh.raycast = () => {};
    scene.add(mesh);
    return () => { geometry.dispose(); material.dispose(); mesh.dispose(); };
  }
  // The forecourt is in the model's ground plane. Cover the recess between
  // the wings with stone and feather only the outside into the photograph.
  const court = new THREE.Mesh(new THREE.PlaneGeometry(104, 90), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `
      varying vec2 ground;
      void main() {
        ground = vec2(position.x,-position.y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 ground;
      float boxDistance(vec2 center, vec2 halfSize) {
        vec2 q = abs(ground-center)-halfSize;
        return length(max(q,0.)) + min(max(q.x,q.y),0.);
      }
      void main() {
        float edge = boxDistance(vec2(-.65,0.),vec2(47.,40.)) - 3.;
        float d = min(boxDistance(vec2(-32.,2.),vec2(11.3,32.5)),
                      boxDistance(vec2(27.,2.),vec2(20.5,32.5)));
        d = min(d, boxDistance(vec2(0.,-9.3), vec2(43.,25.)));
        d = min(d, boxDistance(vec2(-36.5,-28.5),vec2(14.,9.5)));
        vec2 tile = ground / vec2(2.8,1.4);
        vec2 grout = abs(fract(tile+.5)-.5) / max(fwidth(tile),vec2(.001));
        float vein = fract(sin(dot(floor(tile),vec2(7.71,31.18)))*519.2);
        vec3 stone = mix(vec3(.065,.058,.084),vec3(.13,.112,.135),vein);
        stone *= .78 + .22*smoothstep(.0,.65,min(grout.x,grout.y));
        float along = abs(dFdx(d)) > abs(dFdy(d)) ? ground.y : ground.x;
        float lamps = pow(abs(cos(along*.52)),10.);
        vec3 warm = vec3(1.,.47,.13);
        vec3 paving = stone + warm*(.10 + .32*lamps)*exp(-.24*abs(d));
        paving *= .15 + .85*smoothstep(-.5,3.,d);
        paving += warm*.46*exp(-abs(edge+.5)*3.);
        paving *= 1.-.90*smoothstep(-.18,.28,edge);
        gl_FragColor = vec4(paving, 1.-smoothstep(0.,1.35,edge));
        #include <colorspace_fragment>
      }`,
  }));
  court.rotation.x = -Math.PI/2;
  court.position.y = -.01;
  court.raycast = () => {};
  scene.add(court);

  const disposeTrims = batch(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial({ toneMapped: false }), trims);
  const disposePlants = batch(new THREE.IcosahedronGeometry(1), new THREE.MeshStandardMaterial({ flatShading: true }), leaves);
  return { dispose() {
    disposeTrims();
    disposePlants();
    court.geometry.dispose();
    court.material.dispose();
  } };
}
