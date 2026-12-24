import bpy
import sys
import math
import os
from mathutils import Matrix

CAR_ID = sys.argv[1] if len(sys.argv) > 1 else 'kairo'
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets', 'cars', f'{CAR_ID}.glb')

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.cameras, bpy.data.lights):
    for item in list(coll):
        coll.remove(item)


def make_mat(name, base, metallic=0.0, roughness=0.5, coat=0.0, emission=None, emission_strength=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    def set_in(names, value):
        for n in names:
            if n in bsdf.inputs:
                bsdf.inputs[n].default_value = value
                return
    set_in(['Base Color'], (*base, 1.0))
    set_in(['Metallic'], metallic)
    set_in(['Roughness'], roughness)
    if coat:
        set_in(['Coat Weight', 'Clearcoat'], coat)
        set_in(['Coat Roughness', 'Clearcoat Roughness'], 0.12)
    if emission is not None:
        set_in(['Emission Color', 'Emission'], (*emission, 1.0))
        set_in(['Emission Strength'], emission_strength)
    return m


def apply_mods(obj):
    bpy.context.view_layer.objects.active = obj
    for mod in list(obj.modifiers):
        if mod.type == 'BEVEL':
            continue
        bpy.ops.object.modifier_apply(modifier=mod.name)


def shade_smooth(obj):
    for p in obj.data.polygons:
        p.use_smooth = True


def fix_normals(obj):
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    obj.select_set(False)


def box(name, loc, dims, mat, rot=(0, 0, 0), bevel=0.0, parent=None):
    bpy.ops.mesh.primitive_cube_add(location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.dimensions = dims
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if mat:
        o.data.materials.append(mat)
    if bevel > 0:
        mod = o.modifiers.new('bev', 'BEVEL')
        mod.width = bevel
        mod.segments = 2
    if parent:
        o.parent = parent
        o.location = loc
    shade_smooth(o)
    return o


def cyl(name, radius, depth, loc, mat, rot=(0, 0, 0), parent=None, vertices=24, smooth=True):
    bpy.ops.mesh.primitive_cylinder_add(radius=radius, depth=depth, vertices=vertices, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    if mat:
        o.data.materials.append(mat)
    if parent:
        o.parent = parent
        o.location = loc
    if smooth:
        shade_smooth(o)
    return o


def empty(name, loc, parent=None):
    o = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(o)
    o.location = loc
    if parent:
        o.parent = parent
        o.location = loc
    return o


def loft(name, stations, mats, seg_mat=None):
    verts = []
    for st in stations:
        for (y, z) in st['loop']:
            verts.append((st['x'], y, z))
    n = len(stations[0]['loop'])
    faces, fmats = [], []
    for i in range(len(stations) - 1):
        for j in range(n):
            j2 = (j + 1) % n
            faces.append((i * n + j, i * n + j2, (i + 1) * n + j2, (i + 1) * n + j))
            fmats.append(seg_mat(j) if seg_mat else 0)
    for end_i, flip in ((0, True), (len(stations) - 1, False)):
        st = stations[end_i]
        cx = st['x']
        cy = sum(p[0] for p in st['loop']) / n
        cz = sum(p[1] for p in st['loop']) / n
        ci = len(verts)
        verts.append((cx, cy, cz))
        for j in range(n):
            j2 = (j + 1) % n
            tri = (ci, end_i * n + j2, end_i * n + j) if flip else (ci, end_i * n + j, end_i * n + j2)
            faces.append(tri)
            fmats.append(seg_mat(j) if seg_mat else 0)
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    for m in mats:
        mesh.materials.append(m)
    for poly, mi in zip(mesh.polygons, fmats):
        poly.material_index = mi
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def body_loop(hw, zbot, zbelt):
    t = zbelt - zbot
    half = [
        (0.0, zbelt + 0.02),
        (0.82 * hw, zbelt),
        (0.94 * hw, zbelt - 0.07),
        (1.00 * hw, zbot + 0.34 * t),
        (0.96 * hw, zbot + 0.09),
        (0.70 * hw, zbot),
        (0.0, zbot + 0.05),
    ]
    return half + [(-y, z) for (y, z) in reversed(half[:-1])]


def cabin_loop(hwb, hwr, zbot, zroof):
    half = [
        (0.0, zroof + 0.015),
        (0.45 * hwr, zroof),
        (hwr, zroof - 0.055),
        (0.94 * hwb, zbot + (zroof - zbot) * 0.45),
        (hwb, zbot + 0.02),
        (0.0, zbot),
    ]
    return half + [(-y, z) for (y, z) in reversed(half[:-1])]


root = empty('car_root', (0, 0, 0))

paint_rgb = (0.02, 0.12, 0.55) if CAR_ID == 'kairo' else (0.72, 0.14, 0.02)
paint = make_mat(f'paint_{CAR_ID}', paint_rgb, metallic=0.85, roughness=0.3, coat=1.0)
glass = make_mat('glass', (0.015, 0.03, 0.06), metallic=0.9, roughness=0.12)
trim = make_mat('trim_black', (0.012, 0.012, 0.014), metallic=0.3, roughness=0.55)
tire_m = make_mat('tire', (0.012, 0.012, 0.013), metallic=0.0, roughness=0.95)
rim_m = make_mat('rim', (0.72, 0.74, 0.78), metallic=0.9, roughness=0.35)
rim_dark = make_mat('rim_dark', (0.05, 0.05, 0.06), metallic=0.4, roughness=0.6)
caliper_m = make_mat('caliper', (0.55, 0.06, 0.05), metallic=0.2, roughness=0.4)
disc_m = make_mat('brake_disc', (0.28, 0.28, 0.3), metallic=0.9, roughness=0.5)
head_m = make_mat('headlight', (0.9, 0.92, 0.88), metallic=0.1, roughness=0.25, emission=(1.0, 0.88, 0.62), emission_strength=2.2)
tail_m = make_mat('taillight', (0.35, 0.01, 0.03), metallic=0.2, roughness=0.3, emission=(1.0, 0.04, 0.07), emission_strength=1.6)
metal_dark = make_mat('exhaust', (0.16, 0.16, 0.17), metallic=1.0, roughness=0.45)

if CAR_ID == 'kairo':
    body_st = [
        (2.22, 0.68, 0.20, 0.70), (2.10, 0.87, 0.15, 0.88), (1.62, 0.93, 0.12, 0.98),
        (0.7, 0.92, 0.12, 0.99), (-0.5, 0.93, 0.12, 0.99), (-1.6, 0.93, 0.12, 0.98),
        (-2.05, 0.90, 0.15, 0.96), (-2.22, 0.82, 0.22, 0.93),
    ]
    cabin_st = [
        (1.05, 0.78, 0.55, 0.92, 1.06), (0.62, 0.82, 0.60, 0.92, 1.30),
        (0.10, 0.83, 0.62, 0.92, 1.44), (-0.55, 0.83, 0.62, 0.92, 1.45),
        (-1.05, 0.84, 0.66, 0.92, 1.34), (-1.55, 0.85, 0.72, 0.92, 1.10),
        (-1.95, 0.86, 0.78, 0.92, 0.99),
    ]
else:
    body_st = [
        (2.28, 0.70, 0.19, 0.64), (2.14, 0.89, 0.14, 0.82), (1.65, 0.94, 0.11, 0.94),
        (0.7, 0.93, 0.11, 0.95), (-0.5, 0.94, 0.11, 0.95), (-1.65, 0.94, 0.11, 0.94),
        (-2.10, 0.91, 0.14, 0.92), (-2.27, 0.84, 0.20, 0.90),
    ]
    cabin_st = [
        (1.10, 0.78, 0.52, 0.90, 1.02), (0.66, 0.82, 0.58, 0.90, 1.24),
        (0.14, 0.83, 0.60, 0.90, 1.34), (-0.42, 0.83, 0.60, 0.90, 1.33),
        (-0.95, 0.84, 0.63, 0.90, 1.22), (-1.45, 0.85, 0.68, 0.90, 1.05),
        (-1.92, 0.86, 0.74, 0.90, 0.96),
    ]

body = loft('body', [{'x': x, 'loop': body_loop(hw, zb, zt)} for (x, hw, zb, zt) in body_st], [paint])
body.parent = root
sub = body.modifiers.new('sub', 'SUBSURF')
sub.levels = 2
sub.render_levels = 2
apply_mods(body)

cutters = []
for wx in (1.33, -1.33):
    cutters.append(cyl('archcutter', 0.42, 2.4, (wx, 0, 0.34), None, rot=(1.5708, 0, 0)))
for c in cutters:
    c.select_set(True)
bpy.context.view_layer.objects.active = cutters[0]
bpy.ops.object.join()
cutter = bpy.context.active_object
cutter.name = 'archcutter'
bool_mod = body.modifiers.new('arches', 'BOOLEAN')
bool_mod.operation = 'DIFFERENCE'
bool_mod.solver = 'EXACT'
bool_mod.object = cutter
apply_mods(body)
bpy.data.objects.remove(cutter, do_unlink=True)
fix_normals(body)
shade_smooth(body)
for wx in (1.33, -1.33):
    cyl('wheel_tub', 0.405, 1.1, (wx, 0, 0.34), trim, rot=(1.5708, 0, 0), parent=root, vertices=28)

cabin_profile_len = len(cabin_loop(0.8, 0.6, 0.9, 1.3))
def cabin_seg_mat(j):
    return 0 if j in (0, cabin_profile_len - 1) else 1
cabin = loft('cabin', [{'x': x, 'loop': cabin_loop(hwb, hwr, zb, zr)} for (x, hwb, hwr, zb, zr) in cabin_st], [paint, glass], seg_mat=cabin_seg_mat)
cabin.parent = root
sub = cabin.modifiers.new('sub', 'SUBSURF')
sub.levels = 2
sub.render_levels = 2
apply_mods(cabin)
fix_normals(cabin)
shade_smooth(cabin)

front_x = 2.27 if CAR_ID == 'vetra' else 2.22
rear_x = -front_x
box('splitter', (front_x - 0.30, 0, 0.09), (0.34, 1.58, 0.045), trim, bevel=0.015, parent=root)
box('grille', (front_x - 0.02, 0, 0.46), (0.10, 1.08, 0.14), trim, bevel=0.03, parent=root)
box('skirt_L', (0, 0.86, 0.17), (1.55, 0.07, 0.13), trim, bevel=0.02, parent=root)
box('skirt_R', (0, -0.86, 0.17), (1.55, 0.07, 0.13), trim, bevel=0.02, parent=root)
box('diffuser', (rear_x + 0.16, 0, 0.17), (0.30, 1.40, 0.14), trim, rot=(0, -0.18, 0), bevel=0.02, parent=root)
for side, sy in (('L', 1), ('R', -1)):
    box(f'headlight_{side}', (front_x - 0.105, sy * 0.58, 0.66), (0.10, 0.30, 0.09), head_m, bevel=0.03, parent=root)
box('taillight', (rear_x - 0.02, 0, 0.84), (0.09, 1.42, 0.12), tail_m, bevel=0.03, parent=root)
for side, sy in (('L', 1), ('R', -1)):
    box(f'mirror_stalk_{side}', (0.82, sy * 0.93, 1.05), (0.04, 0.16, 0.035), trim, parent=root)
    box(f'mirror_{side}', (0.80, sy * 1.00, 1.08), (0.10, 0.06, 0.15), paint, bevel=0.02, parent=root)

if CAR_ID == 'kairo':
    box('wing', (-2.08, 0, 1.23), (0.30, 1.52, 0.045), trim, rot=(0, -0.10, 0), bevel=0.02, parent=root)
    box('wing_pylon_L', (-2.04, 0.45, 1.09), (0.14, 0.045, 0.27), trim, rot=(0, 0.18, 0), parent=root)
    box('wing_pylon_R', (-2.04, -0.45, 1.09), (0.14, 0.045, 0.27), trim, rot=(0, 0.18, 0), parent=root)
    cyl('exhaust', 0.052, 0.20, (-2.26, -0.35, 0.30), metal_dark, rot=(0, 1.5708, 0), parent=root)
else:
    box('ducktail', (-2.16, 0, 0.99), (0.26, 1.62, 0.05), paint, rot=(0, 0.20, 0), bevel=0.02, parent=root)
    cyl('exhaust_L', 0.045, 0.18, (-2.31, 0.45, 0.28), metal_dark, rot=(0, 1.5708, 0), parent=root)
    cyl('exhaust_R', 0.045, 0.18, (-2.31, -0.45, 0.28), metal_dark, rot=(0, 1.5708, 0), parent=root)


def lathe_tyre(tag, parent):
    half = [(0.200, 0.058), (0.226, 0.073), (0.259, 0.085), (0.289, 0.091), (0.313, 0.091),
            (0.331, 0.085), (0.342, 0.075), (0.346, 0.062), (0.347, 0.051), (0.3442, 0.039),
            (0.3472, 0.027), (0.3476, 0.014), (0.3480, 0.0)]
    profile = [(r, -y) for r, y in reversed(half[:-1])] + half
    seg = 40
    verts = []
    for r, y in profile:
        for j in range(seg):
            a = 2.0 * math.pi * j / seg
            verts.append((r * math.cos(a), y, r * math.sin(a)))
    faces = []
    for i in range(len(profile) - 1):
        for j in range(seg):
            j2 = (j + 1) % seg
            a0 = i * seg + j
            faces.append((a0, a0 + seg, a0 + seg + (j2 - j if j2 > j else seg - j - 1) if False else i * seg + j2, i * seg + j))
    faces = []
    for i in range(len(profile) - 1):
        for j in range(seg):
            j2 = (j + 1) % seg
            faces.append((i * seg + j, (i + 1) * seg + j, (i + 1) * seg + j2, i * seg + j2))
    me = bpy.data.meshes.new(f'tyre_mesh_{tag}')
    me.from_pydata(verts, [], faces)
    me.update()
    me.materials.append(tire_m)
    for poly in me.polygons:
        poly.use_smooth = True
    o = bpy.data.objects.new(f'tire_{tag}', me)
    bpy.context.scene.collection.objects.link(o)
    o.parent = parent
    o.location = (0, 0, 0)
    return o


def make_wheel(tag, x, y):
    side = 1 if y > 0 else -1
    steer = empty(f'steer_{tag}', (x, y, 0.34), parent=root)
    spin = empty(f'spin_{tag}', (0, 0, 0), parent=steer)
    lathe_tyre(tag, spin)
    cyl(f'rim_{tag}', 0.202, 0.13, (0, 0, 0), rim_dark, rot=(1.5708, 0, 0), parent=spin, vertices=28, smooth=False)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.197, minor_radius=0.017, major_segments=36, minor_segments=10, location=(0, side * 0.060, 0), rotation=(1.5708, 0, 0))
    lip = bpy.context.active_object
    lip.name = f'rimlip_{tag}'
    lip.data.materials.append(rim_m)
    lip.parent = spin
    lip.location = (0, side * 0.060, 0)
    shade_smooth(lip)
    cyl(f'disc_{tag}', 0.148, 0.026, (0, -side * 0.030, 0), disc_m, rot=(1.5708, 0, 0), parent=spin, vertices=32, smooth=False)
    bpy.ops.mesh.primitive_cube_add(location=(-0.125, -side * 0.030, 0.03))
    cal = bpy.context.active_object
    cal.name = f'caliper_{tag}'
    cal.dimensions = (0.07, 0.055, 0.13)
    cal.data.materials.append(caliper_m)
    cal.parent = spin
    cal.location = (-0.125, -side * 0.030, 0.03)
    cyl(f'hub_{tag}', 0.055, 0.16, (0, side * 0.012, 0), rim_m, rot=(1.5708, 0, 0), parent=spin, vertices=16, smooth=False)
    cyl(f'cap_{tag}', 0.032, 0.014, (0, side * 0.090, 0), rim_dark, rot=(1.5708, 0, 0), parent=spin, vertices=16, smooth=False)
    for k in range(5):
        ang = k * 1.2566
        bpy.ops.mesh.primitive_cube_add(location=(0, 0, 0))
        sp = bpy.context.active_object
        sp.name = f'spoke_{tag}_{k}'
        sp.data.transform(Matrix.Diagonal((0.185, 0.034, 0.033, 1.0)))
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        sp.data.transform(Matrix.Translation((0.110, 0, 0)) @ Matrix.Rotation(ang, 4, 'Y'))
        sp.data.materials.append(rim_m)
        sp.parent = spin
        sp.location = (0, side * 0.068, 0)


make_wheel('FL', 1.33, 0.82)
make_wheel('FR', 1.33, -0.82)
make_wheel('RL', -1.33, 0.82)
make_wheel('RR', -1.33, -0.82)

os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_apply=True, export_yup=True,
                          export_materials='EXPORT', export_cameras=False, export_lights=False, use_selection=False)
tris = 0
for o in bpy.data.objects:
    if o.type == 'MESH':
        o.data.calc_loop_triangles()
        tris += len(o.data.loop_triangles)
print(f'EXPORTED {CAR_ID} -> {OUT} size={os.path.getsize(OUT)} tris={tris} objects={len(bpy.data.objects)}')
