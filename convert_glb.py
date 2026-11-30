import json
import random
import struct

random.seed(42)  # မီးရောင်နေရာများ ညီညာလှပစေရန်

positions = []
normals = []
indices = []
accessors = []
buffer_views = []
meshes = []
nodes = []
binary_data = bytearray()


def add_box(min_x, min_y, min_z, max_x, max_y, max_z):
    # 3D Box တစ်ခု၏ မျက်နှာပြင် ၆ ဖက်အတွက် Vertex နှင့် Normal များ တွက်ချက်ခြင်း
    p = [
        # Front (+Z)
        [min_x, min_y, max_z],
        [max_x, min_y, max_z],
        [max_x, max_y, max_z],
        [min_x, max_y, max_z],
        # Back (-Z)
        [max_x, min_y, min_z],
        [min_x, min_y, min_z],
        [min_x, max_y, min_z],
        [max_x, max_y, min_z],
        # Top (+Y)
        [min_x, max_y, max_z],
        [max_x, max_y, max_z],
        [max_x, max_y, min_z],
        [min_x, max_y, min_z],
        # Bottom (-Y)
        [min_x, min_y, min_z],
        [max_x, min_y, min_z],
        [max_x, min_y, max_z],
        [min_x, min_y, max_z],
        # Right (+X)
        [max_x, min_y, max_z],
        [max_x, min_y, min_z],
        [max_x, max_y, min_z],
        [max_x, max_y, max_z],
        # Left (-X)
        [min_x, min_y, min_z],
        [min_x, min_y, max_z],
        [min_x, max_y, max_z],
        [min_x, max_y, min_z],
    ]
    n = [
        [0, 0, 1]] * 4 + [[0, 0, -1]] * 4 + [[0, 1, 0]] * 4 + [[0, -1, 0]] * 4 + [[1, 0, 0]] * 4 + [[-1, 0, 0]] * 4
    base_idx = len(positions)
    positions.extend(p)
    normals.extend(n)
    for face in range(6):
        v = base_idx + face * 4
        indices.extend([v, v + 1, v + 2, v, v + 2, v + 3])


def build_mesh_part(name, boxes, material_idx):
    global positions, normals, indices, binary_data
    positions, normals, indices = [], [], []
    for b in boxes:
        add_box(*b)

    if not positions:
        return

    min_v = [min(p[i] for p in positions) for i in range(3)]
    max_v = [max(p[i] for p in positions) for i in range(3)]

    # Pack Positions
    pos_bytes = b"".join(struct.pack("<fff", *p) for p in positions)
    pos_bv = len(buffer_views)
    buffer_views.append(
        {"buffer": 0, "byteOffset": len(binary_data), "byteLength": len(pos_bytes), "target": 34962}
    )
    binary_data.extend(pos_bytes)
    pos_acc = len(accessors)
    accessors.append({
        "bufferView": pos_bv,
        "byteOffset": 0,
        "componentType": 5126,
        "count": len(positions),
        "type": "VEC3",
        "min": min_v,
        "max": max_v,
    })

    # Pack Normals
    norm_bytes = b"".join(struct.pack("<fff", *n) for n in normals)
    norm_bv = len(buffer_views)
    buffer_views.append(
        {"buffer": 0, "byteOffset": len(binary_data), "byteLength": len(norm_bytes), "target": 34962}
    )
    binary_data.extend(norm_bytes)
    norm_acc = len(accessors)
    accessors.append({
        "bufferView": norm_bv,
        "byteOffset": 0,
        "componentType": 5126,
        "count": len(normals),
        "type": "VEC3",
    })

    # Pack Indices (UINT32 for large combined meshes)
    idx_bytes = b"".join(struct.pack("<I", i) for i in indices)
    idx_bv = len(buffer_views)
    buffer_views.append(
        {"buffer": 0, "byteOffset": len(binary_data), "byteLength": len(idx_bytes), "target": 34963}
    )
    binary_data.extend(idx_bytes)
    idx_acc = len(accessors)
    accessors.append({
        "bufferView": idx_bv,
        "byteOffset": 0,
        "componentType": 5125,
        "count": len(indices),
        "type": "SCALAR",
    })

    mesh_idx = len(meshes)
    meshes.append({
        "name": name,
        "primitives": [{
            "attributes": {"POSITION": pos_acc, "NORMAL": norm_acc},
            "indices": idx_acc,
            "material": material_idx,
        }],
    })
    nodes.append({"name": name, "mesh": mesh_idx})


# Geometry Lists
concrete_boxes = []
dark_glass_boxes = []
balcony_glass_boxes = []
warm_light_boxes = []
pool_boxes = []

# 1. Podium & Lobby Base (Ground to Level 3)
concrete_boxes.extend([
    (-46.5, 0.0, -26.5, 46.5, 0.6, 26.5),  # Ground Plinth
    (-46.2, 3.6, -26.2, 46.2, 4.0, 26.2),  # Level 1 Slab
    (-46.2, 7.1, -26.2, 46.2, 7.5, 26.2),  # Level 2 Slab
    (-46.5, 10.2, -26.5, 46.5, 10.8, 26.5),  # Level 3 Skydeck Slab
])
dark_glass_boxes.append((-45.8, 0.6, -25.8, 45.8, 10.2, 25.8))

# Lobby Entrance Warm Glowing Windows (ပုံထဲကအတိုင်း အောက်ခြေ Lobby မီးရောင်များ)
for lx in range(-40, 40, 8):
    warm_light_boxes.append((lx + 0.5, 0.7, 25.85, lx + 6.5, 3.5, 25.95))
    warm_light_boxes.append((lx + 0.5, 0.7, -25.95, lx + 6.5, 3.5, -25.85))

# Central Skydeck Swimming Pool
pool_boxes.append((-8.5, 10.8, -16.0, 8.5, 11.3, 16.0))


# 2. Tower A & Tower B Builder (ပုံထဲက ဒီဇိုင်းအတိုင်း)
def build_tower(x_min, x_max, z_min, z_max):
    # အတွင်းဘက် မှန်သားကိုယ်ထည် (Dark Reflective Curtain Wall)
    dark_glass_boxes.append((x_min + 0.6, 10.8, z_min + 0.6, x_max - 0.6, 78.0, z_max - 0.6))

    # ပုံထဲကအတိုင်း အဆောက်အဦကို အပိုင်း ၃ ပိုင်း ပိုင်းထားသော ဒေါင်လိုက် ကွန်ကရစ်တိုင်မကြီးများ
    w = x_max - x_min
    c1 = x_min + w * 0.31
    c2 = x_min + w * 0.69
    col_positions = [x_min - 0.2, c1, c2, x_max + 0.2]
    for cx in col_positions:
        concrete_boxes.append((cx - 0.55, 10.8, z_min - 0.8, cx + 0.55, 80.5, z_max + 0.8))

    # အလွှာတိုင်း (Floor 4 မှ 22 အထိ) လေသာဆောင် (Balcony) နှင့် မီးရောင်များ
    num_floors = 19
    start_y = 10.8
    floor_h = 3.5

    for f in range(num_floors):
        y0 = start_y + f * floor_h
        y1 = y0 + floor_h

        # အပြင်ဘက်သို့ ငေါထွက်နေသော လေသာဆောင် ကြမ်းခင်းပြား (Cantilevered Balcony Slab)
        concrete_boxes.append((x_min - 1.2, y1 - 0.32, z_min - 1.4, x_max + 1.2, y1, z_max + 1.4))

        # လေသာဆောင် မှန်လက်ရန်း (Balcony Glass Railing)
        rail_h = 1.05
        balcony_glass_boxes.extend([
            (x_min - 1.15, y1, z_max + 1.3, x_max + 1.15, y1 + rail_h, z_max + 1.38),  # Front
            (x_min - 1.15, y1, z_min - 1.38, x_max + 1.15, y1 + rail_h, z_min - 1.3),  # Back
            (x_min - 1.18, y1, z_min - 1.35, x_min - 1.1, y1 + rail_h, z_max + 1.35),  # Left
            (x_max + 1.1, y1, z_min - 1.35, x_max + 1.18, y1 + rail_h, z_max + 1.35),  # Right
        ])

        # အခန်းတွင်း ရွှေဝါရောင် မီးရောင်ကွက်များ (Warm Interior Lit Rooms)
        sections = [(x_min + 1.0, c1 - 0.8), (c1 + 0.8, c2 - 0.8), (c2 + 0.8, x_max - 1.0)]
        for sx0, sx1 in sections:
            # ကျပန်း အခန်းမီးလင်းနေဟန် (သို့မဟုတ် အပေါ်ဆုံးထပ် Penthouse မီးအပြည့်)
            if f == num_floors - 1 or random.random() < 0.38:
                warm_light_boxes.append((sx0 + 0.4, y0 + 0.3, z_max - 0.55, sx1 - 0.4, y1 - 0.45, z_max - 0.48))
            if f == num_floors - 1 or random.random() < 0.38:
                warm_light_boxes.append((sx0 + 0.4, y0 + 0.3, z_min + 0.48, sx1 - 0.4, y1 - 0.45, z_min + 0.55))

    # အပေါ်ဆုံးထပ် ခေါင်မိုးဘောင် (Penthouse Crown Roof)
    crown_y = start_y + num_floors * floor_h
    concrete_boxes.append((x_min - 1.3, crown_y + 2.6, z_min - 1.5, x_max + 1.3, crown_y + 3.2, z_max + 1.5))


# Build Tower A (Left) & Tower B (Right)
build_tower(-43.0, -8.0, -22.0, 20.0)
build_tower(8.0, 43.0, -22.0, 20.0)

# Materials Definition (ပုံထဲကအတိုင်း အရောင်အသွေး အပြည့်အစုံ)
materials = [
    {
        # 0: Concrete Slabs & Columns (Warm Architectural Grey-Beige)
        "name": "Architectural_Concrete",
        "pbrMetallicRoughness": {
            "baseColorFactor": [0.76, 0.74, 0.71, 1.0],
            "metallicFactor": 0.05,
            "roughnessFactor": 0.72,
        },
        "alphaMode": "OPAQUE",
        "doubleSided": True,
    },
    {
        # 1: Dark Blue-Grey Reflective Curtain Wall (Opaque)
        "name": "Curtain_Wall_Glass",
        "pbrMetallicRoughness": {
            "baseColorFactor": [0.10, 0.16, 0.24, 1.0],
            "metallicFactor": 0.85,
            "roughnessFactor": 0.12,
        },
        "alphaMode": "OPAQUE",
        "doubleSided": True,
    },
    {
        # 2: Balcony Tinted Glass Railing
        "name": "Balcony_Railing_Glass",
        "pbrMetallicRoughness": {
            "baseColorFactor": [0.22, 0.32, 0.42, 0.78],
            "metallicFactor": 0.4,
            "roughnessFactor": 0.15,
        },
        "alphaMode": "BLEND",
        "doubleSided": True,
    },
    {
        # 3: Warm Interior Apartment Glow (Emissive Gold/Amber)
        "name": "Warm_Interior_Lights",
        "pbrMetallicRoughness": {
            "baseColorFactor": [1.0, 0.78, 0.35, 1.0],
            "metallicFactor": 0.0,
            "roughnessFactor": 0.4,
        },
        "emissiveFactor": [1.0, 0.68, 0.22],
        "alphaMode": "OPAQUE",
        "doubleSided": True,
    },
    {
        # 4: Skydeck Swimming Pool
        "name": "Pool_Water",
        "pbrMetallicRoughness": {
            "baseColorFactor": [0.04, 0.52, 0.76, 1.0],
            "metallicFactor": 0.1,
            "roughnessFactor": 0.1,
        },
        "alphaMode": "OPAQUE",
        "doubleSided": True,
    },
]

build_mesh_part("Concrete_Structure_and_Balconies", concrete_boxes, 0)
build_mesh_part("Main_Glass_Facade", dark_glass_boxes, 1)
build_mesh_part("Balcony_Glass_Railings", balcony_glass_boxes, 2)
build_mesh_part("Interior_Warm_Lights", warm_light_boxes, 3)
build_mesh_part("Central_Pool_Skydeck", pool_boxes, 4)

# Pad binary buffer to 4 bytes
bin_padding = (4 - (len(binary_data) % 4)) % 4
binary_data.extend(b"\x00" * bin_padding)

gltf = {
    "asset": {"version": "2.0", "generator": "MAX Residence Luxury Architectural Generator"},
    "scene": 0,
    "scenes": [{"name": "MAX_RESIDENCE_SCENE", "nodes": list(range(len(nodes)))}],
    "nodes": nodes,
    "meshes": meshes,
    "materials": materials,
    "accessors": accessors,
    "bufferViews": buffer_views,
    "buffers": [{"byteLength": len(binary_data)}],
}

json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
json_padding = (4 - (len(json_bytes) % 4)) % 4
json_bytes += b" " * json_padding

json_chunk = struct.pack("<II", len(json_bytes), 0x4E4F534A) + json_bytes
bin_chunk = struct.pack("<II", len(binary_data), 0x004E4942) + binary_data
total_len = 12 + len(json_chunk) + len(bin_chunk)
header = struct.pack("<III", 0x46546C67, 2, total_len)

output_file = "MAX_RESIDENCE_Luxury_Night.glb"
with open(output_file, "wb") as f:
    f.write(header + json_chunk + bin_chunk)

print("Successfully generated:", output_file)