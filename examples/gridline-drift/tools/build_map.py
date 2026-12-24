import bpy
import json
import math
import os
import sys

import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = json.load(open(os.path.join(HERE, 'mapdata.json')))
OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else os.path.join(os.path.dirname(HERE), 'assets', 'map.glb')
WATER = DATA['waterLevel']


def clamp(v, a, b):
    return min(b, max(a, v))


def lerp(a, b, t):
    return a + (b - a) * t


def smooth(x, a, b):
    t = clamp((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def raw_h(x, z):
    h = (11 + 6 * math.sin(x * 0.011 + 1.7) * math.cos(z * 0.009 - 0.6)
         + 3.5 * math.sin(x * 0.033 + z * 0.021)
         + 1.6 * math.sin(x * 0.09) * math.sin(z * 0.07 + 2.0)
         + 0.7 * math.sin(x * 0.023 - z * 0.031))
    r = math.hypot(x, z)
    h += smooth(r, 640, 1000) * (46 + 22 * math.sin(x * 0.008 - z * 0.006) + 14 * math.sin(z * 0.013 + 1.2))
    lake = smooth(z, 300, 470) * (1 - smooth(abs(x), 620, 860))
    return lerp(h, -5, lake)


ALL_PTS = []
for road in DATA['roads']:
    for p in road['points']:
        ALL_PTS.append((p['x'], p['y'], p['z']))
RX = np.array([p[0] for p in ALL_PTS])
RY = np.array([p[1] for p in ALL_PTS])
RZ = np.array([p[2] for p in ALL_PTS])


def nearest_np(X, Z):
    X = np.asarray(X, dtype=np.float64).ravel()
    Z = np.asarray(Z, dtype=np.float64).ravel()
    best_i = np.zeros(X.shape, dtype=np.int64)
    best_d = np.full(X.shape, np.inf)
    for s in range(0, X.size, 4000):
        dx = X[s:s + 4000, None] - RX[None, :]
        dz = Z[s:s + 4000, None] - RZ[None, :]
        d2 = dx * dx + dz * dz
        idx = np.argmin(d2, axis=1)
        best_i[s:s + 4000] = idx
        best_d[s:s + 4000] = np.sqrt(d2[np.arange(idx.size), idx])
    return best_i, best_d


def raw_h_np(X, Z):
    def sm(x, a, b):
        t = np.clip((x - a) / (b - a), 0.0, 1.0)
        return t * t * (3 - 2 * t)
    h = (11 + 6 * np.sin(X * 0.011 + 1.7) * np.cos(Z * 0.009 - 0.6)
         + 3.5 * np.sin(X * 0.033 + Z * 0.021)
         + 1.6 * np.sin(X * 0.09) * np.sin(Z * 0.07 + 2.0)
         + 0.7 * np.sin(X * 0.023 - Z * 0.031))
    r = np.hypot(X, Z)
    h = h + sm(r, 640, 1000) * (46 + 22 * np.sin(X * 0.008 - Z * 0.006) + 14 * np.sin(Z * 0.013 + 1.2))
    lake = sm(Z, 300, 470) * (1 - sm(np.abs(X), 620, 860))
    return h + (-5 - h) * lake


def terrain_np(X, Z):
    shape = np.asarray(X).shape
    idx, d = nearest_np(X, Z)
    raw = raw_h_np(np.asarray(X, dtype=np.float64).ravel(), np.asarray(Z, dtype=np.float64).ravel())
    t = np.clip((d - 7) / (26 - 7), 0.0, 1.0)
    smv = t * t * (3 - 2 * t)
    h = raw + ((RY[idx] - 0.12) - raw) * (1 - smv)
    return h.reshape(shape), d.reshape(shape)


def terrain_h(x, z):
    h, d = terrain_np(np.array([x]), np.array([z]))
    return float(h[0])


for v in DATA['validation']:
    err = abs(terrain_h(v['x'], v['z']) - v['h'])
    assert err < 1e-3, f"height port mismatch {err} at {v['x']},{v['z']}"
print('height port validated against', len(DATA['validation']), 'samples')

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)


def lin(hexv):
    out = []
    for shift in (16, 8, 0):
        c = ((hexv >> shift) & 255) / 255.0
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return tuple(out)


def lerp3(a, b, t):
    return (lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t))


def make_mat(name, hexv, rough=0.85, metal=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (*lin(hexv), 1.0)
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    return m


def vcol_mat(name, rough=0.95):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']
    vc = nt.nodes.new('ShaderNodeVertexColor')
    nt.links.new(vc.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = rough
    return m


TERRAIN_MAT = vcol_mat('terrain_mat', 1.0)
ROAD_MAT = vcol_mat('road_mat', 0.95)
WALL_CREAM = make_mat('wall_cream', 0xe8dcc4)
WALL_BRICK = make_mat('wall_brick', 0xa85f4a)
WALL_WOOD = make_mat('wall_wood', 0x8a6a4a)
WALL_GREY = make_mat('wall_grey', 0x9aa0a4)
ROOF_SLATE = make_mat('roof_slate', 0x3d4450)
ROOF_RED = make_mat('roof_red', 0x9c3a34)
TRIM_WHITE = make_mat('trim_white', 0xf2f0e8)
METAL = make_mat('metal', 0x8f969f, 0.5, 0.6)
DARK = make_mat('dark_trim', 0x232830, 0.7)
GRAVEL_PILE = make_mat('gravel', 0x9a8a74)
CONT_BLUE = make_mat('cont_blue', 0x2c6bef, 0.6, 0.3)
CONT_ORANGE = make_mat('cont_orange', 0xd9761a, 0.6, 0.3)
CONT_GREEN = make_mat('cont_green', 0x3f8a4c, 0.6, 0.3)
CONT_RUST = make_mat('cont_rust', 0x8a4a34, 0.7, 0.2)
TENT_MAT = make_mat('tent_canvas', 0xe8e2d2, 0.9)
TENT_RED = make_mat('tent_red', 0xb0483a, 0.9)

CREATED = []
COLLIDERS = []


def _finish(name, verts_game, faces, mat, colors, smooth_shade):
    verts = [(x, -z, y) for x, y, z in verts_game]
    me = bpy.data.meshes.new(name + '_mesh')
    me.from_pydata(verts, [], faces)
    me.update()
    if colors is not None:
        attr = me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='POINT')
        for i, c in enumerate(colors):
            attr.data[i].color = (c[0], c[1], c[2], 1.0)
    if mat is not None:
        me.materials.append(mat)
    if smooth_shade:
        try:
            for p in me.polygons:
                p.use_smooth = True
        except Exception:
            pass
    me.flip_normals()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    CREATED.append(o)
    return o


CUBE_FACES = [(4, 5, 6, 7), (1, 0, 3, 2), (5, 1, 2, 6), (0, 4, 7, 3), (2, 3, 7, 6), (0, 1, 5, 4)]


def _rot(x, z, yaw):
    c = math.cos(yaw)
    s = math.sin(yaw)
    return (x * c + z * s, -x * s + z * c)


def box_mesh(name, cx, cy, cz, yaw, sx, sy, sz, mat, smooth_shade=False):
    corners = []
    for lx, ly, lz in [(-1, -1, -1), (1, -1, -1), (1, 1, -1), (-1, 1, -1),
                       (-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)]:
        rx, rz = _rot(lx * sx / 2, lz * sz / 2, yaw)
        corners.append((cx + rx, cy + ly * sy / 2, cz + rz))
    return _finish(name, corners, CUBE_FACES, mat, None, smooth_shade)


def gable_mesh(name, cx, cy, cz, yaw, sx, sy, sz, mat, ridge='x'):
    corners = []
    for lx, ly, lz in [(-1, -1, -1), (1, -1, -1), (1, 1, -1), (-1, 1, -1),
                       (-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)]:
        if ly > 0:
            if ridge == 'x':
                lz = 0.0
            else:
                lx = 0.0
        rx, rz = _rot(lx * sx / 2, lz * sz / 2, yaw)
        corners.append((cx + rx, cy + ly * sy / 2, cz + rz))
    return _finish(name, corners, CUBE_FACES, mat, None, False)


def _perimeter(sx, sz, step=3.0):
    nx = max(1, int(round(sx / step)))
    nz = max(1, int(round(sz / step)))
    pts = []
    for i in range(nx):
        pts.append((-sx / 2 + sx * i / nx, sz / 2))
    for i in range(nz):
        pts.append((sx / 2, sz / 2 - sz * i / nz))
    for i in range(nx):
        pts.append((sx / 2 - sx * i / nx, -sz / 2))
    for i in range(nz):
        pts.append((-sx / 2, -sz / 2 + sz * i / nz))
    return pts


def mesh_h(x, z):
    fx = (x + SIZE / 2) / SIZE * SEG
    fz = (z + SIZE / 2) / SIZE * SEG
    ix = clamp(int(math.floor(fx)), 0, SEG - 1)
    iz = clamp(int(math.floor(fz)), 0, SEG - 1)
    tx = clamp(fx - ix, 0.0, 1.0)
    tz = clamp(fz - iz, 0.0, 1.0)
    h00 = float(H[iz, ix])
    h10 = float(H[iz, ix + 1])
    h01 = float(H[iz + 1, ix])
    h11 = float(H[iz + 1, ix + 1])
    return lerp(lerp(h00, h10, tx), lerp(h01, h11, tx), tz)


def skirt_mesh(name, cx, cz, yaw, sx, sz, top_y, mat):
    per = _perimeter(sx, sz, 2.0)
    bot = []
    top = []
    for lx, lz in per:
        rx, rz = _rot(lx, lz, yaw)
        wx, wz = cx + rx, cz + rz
        bot.append((wx, mesh_h(wx, wz) - 0.7, wz))
        top.append((wx, top_y, wz))
    verts = bot + top
    n = len(per)
    faces = []
    for i in range(n):
        j = (i + 1) % n
        faces.append((i, j, n + j, n + i))
    return _finish(name, verts, faces, mat, None, False)


def cyl_mesh(name, cx, cy, cz, axis, r0, r1, length, mat, seg=14, caps=True):
    ax = Vector(axis).normalized()
    ref = Vector((0, 1, 0)) if abs(ax.y) < 0.9 else Vector((1, 0, 0))
    u = ax.cross(ref).normalized()
    v = ax.cross(u).normalized()
    c = Vector((cx, cy, cz))
    verts = []
    rings = [(-length / 2, r0), (length / 2, r1)]
    for off, r in rings:
        for j in range(seg):
            a = 2 * math.pi * j / seg
            p = c + ax * off + (u * math.cos(a) + v * math.sin(a)) * r
            verts.append((p.x, p.y, p.z))
    faces = []
    for j in range(seg):
        j2 = (j + 1) % seg
        faces.append((j, seg + j, seg + j2, j2))
    if caps:
        cb = len(verts)
        verts.append(tuple(c - ax * (length / 2)))
        ct = len(verts)
        verts.append(tuple(c + ax * (length / 2)))
        for j in range(seg):
            j2 = (j + 1) % seg
            faces.append((cb, j2, j))
            faces.append((ct, seg + j, seg + j2))
    return _finish(name, verts, faces, mat, None, True)


def add_collider(cx, cz, r):
    COLLIDERS.append({'x': round(cx, 2), 'z': round(cz, 2), 'r': round(r, 2)})


SIZE = 2300.0
SEG = 210
xs = np.linspace(-SIZE / 2, SIZE / 2, SEG + 1)
GX, GZ = np.meshgrid(xs, xs)
H, RD = terrain_np(GX, GZ)
HGX = np.zeros_like(H)
HGZ = np.zeros_like(H)
HGX[:, 1:-1] = H[:, 2:] - H[:, :-2]
HGX[:, 0] = H[:, 1] - H[:, 0]
HGX[:, -1] = H[:, -1] - H[:, -2]
HGZ[1:-1, :] = H[2:, :] - H[:-2, :]
HGZ[0, :] = H[1, :] - H[0, :]
HGZ[-1, :] = H[-1, :] - H[-2, :]
SLOPE = np.hypot(HGX, HGZ) / ((SIZE / SEG) * 2)
NN = 0.5 + 0.5 * np.sin(GX * 0.17 + GZ * 0.11) * np.sin(GX * 0.05 - GZ * 0.23)
C_GRASS = lin(0x55803c)
C_GRASS2 = lin(0x6f9a48)
C_DIRT = lin(0x8a7358)
C_ROCK = lin(0x7d7f85)
C_SAND = lin(0xc2b28a)
C_SNOW = lin(0xeef2f5)
verts = []
cols = []
for iz in range(SEG + 1):
    for ix in range(SEG + 1):
        x = float(GX[iz, ix])
        z = float(GZ[iz, ix])
        y = float(H[iz, ix])
        verts.append((x, y, z))
        c = lerp3(C_GRASS, C_GRASS2, float(NN[iz, ix]))
        if y > 95:
            c = lerp3(c, C_SNOW, min(1.0, (y - 95) / 55))
        elif SLOPE[iz, ix] > 0.55:
            c = lerp3(c, C_ROCK, min(1.0, (float(SLOPE[iz, ix]) - 0.55) * 1.6))
        if y < WATER + 1.6:
            c = lerp3(c, C_SAND, 0.75)
        d = float(RD[iz, ix])
        if d < 13:
            c = lerp3(c, C_DIRT, 1 - clamp((d - 7.5) / 5.5, 0.0, 1.0))
        cols.append(c)
faces = []
for iz in range(SEG):
    for ix in range(SEG):
        a = iz * (SEG + 1) + ix
        b = a + 1
        c = a + SEG + 1
        faces.append((a, c, c + 1, b))
_finish('terrain', verts, faces, TERRAIN_MAT, cols, True)

C_ASPH = lin(0x2c3036)
C_ASPH2 = lin(0x343942)
C_GRAV = lin(0x8a7355)
C_GRAV2 = lin(0x77624a)
C_EDGE = lin(0xd8dde3)
C_KERB = lin(0x9c3a34)
C_NA = lin(0x2e333b)
C_NB = lin(0x383e47)
C_NG_A = lin(0x7d6750)
C_NG_B = lin(0x6b5844)
C_NEDGE = lin(0xcfd6de)


def resample(points, closed, step=4.0):
    rows = []
    n = len(points)
    spans = range(n) if closed else range(n - 1)
    for i in spans:
        a = points[i]
        b = points[(i + 1) % n]
        d = math.hypot(b['x'] - a['x'], b['z'] - a['z'])
        k = max(1, int(math.ceil(d / step)))
        for j in range(k):
            t = j / k
            rows.append({
                'x': lerp(a['x'], b['x'], t), 'y': lerp(a['y'], b['y'], t), 'z': lerp(a['z'], b['z'], t),
                'rx': lerp(a['rx'], b['rx'], t), 'rz': lerp(a['rz'], b['rz'], t),
                's': lerp(a.get('s', 0), b.get('s', a.get('s', 0)), t), 'kind': a.get('kind', 'Asphalt'),
            })
    if not closed:
        rows.append(points[-1])
    return rows


def build_ribbon(road, across, crown_k, lift, main_style):
    rows = resample(road['points'], road['closed'])
    half = across[-1]
    skirt_off = half + 2.6
    full = [-skirt_off] + list(across) + [skirt_off]
    verts = []
    cols = []
    skirt_xz = []
    mats_rows = []
    for row in rows:
        gravel = row.get('kind') == 'Gravel'
        for off in full:
            x = row['x'] + row['rx'] * off
            z = row['z'] + row['rz'] * off
            is_skirt = abs(off) > half
            if is_skirt:
                y = row['y'] - 0.3
                c = C_DIRT
                skirt_xz.append((len(verts), x, z))
            else:
                crown = crown_k * max(0.0, 1 - (off / half) ** 2)
                y = row['y'] + crown + lift
                if main_style and abs(off) > 5.6:
                    y -= 0.05
                srow = row.get('s', 0)
                if main_style:
                    au = abs(off) / half
                    if au > 0.93:
                        c = C_EDGE if (math.floor(srow / 9) % 2) else C_KERB
                        if gravel:
                            c = C_GRAV2
                    elif gravel:
                        c = lerp3(C_GRAV, C_GRAV2, 0.5 + 0.5 * math.sin(srow * 0.7 + off))
                        if abs(abs(off) - 2.1) < 0.8:
                            c = tuple(v * 0.82 for v in c)
                    else:
                        c = lerp3(C_ASPH, C_ASPH2, 0.5 + 0.5 * math.sin(srow * 0.35 + off * 1.7))
                        if abs(abs(off) - 3.1) < 0.55:
                            c = tuple(v * 0.78 for v in c)
                        if abs(off) < 0.09:
                            c = lerp3(c, C_EDGE, 0.12)
                else:
                    ca, cb = (C_NG_A, C_NG_B) if gravel else (C_NA, C_NB)
                    c = lerp3(ca, cb, 0.5 + 0.5 * math.sin(srow * 0.8 + off * 1.3))
                    if abs(off) > 5.7:
                        c = C_NEDGE
            verts.append((x, y, z))
            cols.append(c)
    if skirt_xz:
        qx = np.array([q[1] for q in skirt_xz])
        qz = np.array([q[2] for q in skirt_xz])
        qh, _ = terrain_np(qx, qz)
        for (vi, _, _), hh in zip(skirt_xz, qh):
            x, y, z = verts[vi]
            verts[vi] = (x, float(hh) - 0.12, z)
    faces = []
    ncol = len(full)
    nrows = len(rows)
    lim = nrows if road['closed'] else nrows - 1
    for i in range(lim):
        a_base = i * ncol
        b_base = ((i + 1) % nrows) * ncol
        for k in range(ncol - 1):
            faces.append((a_base + k, b_base + k, b_base + k + 1, a_base + k + 1))
    return _finish('road_' + road['id'], verts, faces, ROAD_MAT, cols, True)


road_by_id = {r['id']: r for r in DATA['roads']}
build_ribbon(road_by_id['main'], [-6.2, -4.6, -3.1, -1.6, 0, 1.6, 3.1, 4.6, 6.2], 0.14, 0.0, True)
for j, rid in enumerate(['harbor', 'meadow', 'cedar', 'shore']):
    build_ribbon(road_by_id[rid], [-6.2, -4.0, -2.0, 0, 2.0, 4.0, 6.2], 0.13, 0.02 * (j + 1), False)

DEST = {d['name']: d for d in DATA['destinations']}


def dpos(d, along, right):
    return (d['x'] + d['fx'] * along + d['rx'] * right, d['z'] + d['fz'] * along + d['rz'] * right)


def ground_y(x, z, drop=0.45):
    return terrain_h(x, z) - drop


def _road_dist(x, z):
    dd = (RX - x) ** 2 + (RZ - z) ** 2
    return float(np.sqrt(dd.min()))


def _footprint_min_h(x, z, yaw, sx, sz):
    hs = []
    for lx, lz in [(-sx / 2, -sz / 2), (sx / 2, -sz / 2), (sx / 2, sz / 2), (-sx / 2, sz / 2)]:
        rx, rz = _rot(lx, lz, yaw)
        hs.append(terrain_h(x + rx, z + rz))
    return min(hs)


def collider_row(x, z, yaw, sx, sz):
    long_is_z = sz >= sx
    long_dim = sz if long_is_z else sx
    short_dim = sx if long_is_z else sz
    r = short_dim * 0.5 + 0.4
    n = max(1, int(round(long_dim / max(short_dim, 1.0))))
    pts = []
    for i in range(n):
        t = 0.0 if n == 1 else -0.33 + 0.66 * i / (n - 1)
        off = t * long_dim
        lx, lz = (0.0, off) if long_is_z else (off, 0.0)
        rx, rz = _rot(lx, lz, yaw)
        pts.append((x + rx, z + rz, r))
    return pts


def _place(name, d, along, right, yaw, sx, sz):
    sgn = 3.0 if right >= 0 else -3.0
    tries = [(along, right), (along - 14, right), (along + 14, right),
             (along, right * 1.35 + sgn), (along - 14, right * 1.3),
             (along + 14, -right), (along, -right * 1.3),
             (along - 24, right * 1.5), (along + 24, -right * 1.3),
             (along - 24, -right), (along + 24, right),
             (along - 24, -right * 1.4), (along + 24, right * 1.4),
             (along - 34, -right), (along + 34, right),
             (along - 14, -right * 1.2), (along + 14, right * 1.2),
             (along, right * 0.75), (along - 20, right * 0.75), (along + 20, -right * 0.75)]
    seen = []
    for al, rt in tries:
        if any(abs(al - a2) < 1.0 and abs(rt - r2) < 0.5 for a2, r2 in seen):
            continue
        seen.append((al, rt))
        x, z = dpos(d, al, rt)
        circles = collider_row(x, z, yaw, sx, sz)
        if _footprint_min_h(x, z, yaw, sx, sz) < WATER + 0.35:
            continue
        if all(_road_dist(cx, cz) >= r + 7.3 for cx, cz, r in circles):
            return x, z, circles
    print(f'SKIP {name}: no dry/clear spot')
    return None


def building(name, d, along, right, yaw_off, sx, sz, wall_h, wall_mat, roof_mat, roof_h=1.6, ridge='z'):
    yaw = d['yaw'] + yaw_off
    got = _place(name, d, along, right, yaw, sx, sz)
    if not got:
        return None
    x, z, circles = got
    centre_h = terrain_h(x, z)
    skirt_mesh('bld_' + name + '_plinth', x, z, yaw, sx + 0.35, sz + 0.35, centre_h + 0.12, WALL_GREY)
    base = centre_h - 0.85
    box_mesh('bld_' + name + '_walls', x, base + wall_h / 2, z, yaw, sx, wall_h, sz, wall_mat)
    gable_mesh('bld_' + name + '_roof', x, base + wall_h + roof_h / 2, z, yaw, sx + 0.5, roof_h, sz + 0.5, roof_mat, ridge)
    for cx, cz, r in circles:
        add_collider(cx, cz, r)
    return (x, z)


def tent(name, d, along, right, yaw_off, sx, sz, h, mat):
    yaw = d['yaw'] + yaw_off
    got = _place(name, d, along, right, yaw, sx, sz)
    if not got:
        return None
    x, z, circles = got
    base = terrain_h(x, z) - 0.35
    skirt_mesh('bld_' + name + '_skirt', x, z, yaw, sx, sz, base + 0.9, mat)
    gable_mesh('bld_' + name, x, base + 0.85 + h / 2, z, yaw, sx, h, sz, mat, 'x')
    for cx, cz, r in circles:
        add_collider(cx, cz, r)
    return (x, z)


fest = DEST['Festival']
sx_, sz_ = dpos(fest, -3, -18)
gy = terrain_h(sx_, sz_)
skirt_mesh('bld_stage_plinth', sx_, sz_, fest['yaw'], 14.35, 7.35, gy + 0.25, WALL_GREY)
box_mesh('bld_stage_floor', sx_, gy - 0.2 + 0.6, sz_, fest['yaw'], 14, 1.2, 7, DARK)
box_mesh('bld_stage_back', sx_ - fest['rx'] * 3.2, gy - 0.2 + 2.9, sz_ - fest['rz'] * 3.2, fest['yaw'], 14, 5.8, 0.5, DARK)
for sgn in (-1, 1):
    px, pz = dpos(fest, -3 + sgn * 7.4, -18)
    box_mesh('bld_stage_post', px, gy - 0.2 + 3.0, pz, fest['yaw'], 0.35, 6.4, 0.35, METAL)
    box_mesh('bld_stage_speaker', *dpos(fest, -3 + sgn * 6.2, -14.2), fest['yaw'], 1.2, 3.2, 1.2, DARK) if False else None
    spx, spz = dpos(fest, -3 + sgn * 6.0, -13.8)
    box_mesh('bld_stage_spk', spx, terrain_h(spx, spz) - 0.2 + 1.6, spz, fest['yaw'], 1.2, 3.2, 1.2, DARK)
for _cx, _cz, _r in collider_row(sx_, sz_, fest['yaw'], 14, 7):
    add_collider(_cx, _cz, _r)
for i, (al, rt) in enumerate([(-16, 14), (-7, 15), (3, 14), (12, 15), (20, 14), (-12, -13), (8, -14), (17, -13)]):
    tent(f'festtent_{i}', fest, al, rt, 0.15 * ((i % 3) - 1), 4.2, 5.4, 2.7, TENT_RED if i % 3 == 0 else TENT_MAT)

harb = DEST['Harbor Junction']
building('harbor_shed_a', harb, -9, -16, 0, 11, 24, 4.6, WALL_GREY, ROOF_SLATE, 2.2, 'z')
building('harbor_shed_b', harb, 16, 20, 0.04, 10, 20, 4.2, WALL_BRICK, ROOF_SLATE, 2.0, 'z')
cont_mats = [CONT_BLUE, CONT_ORANGE, CONT_GREEN, CONT_RUST]
for i, (al, rt) in enumerate([(16, -16), (16, -12.8), (22.5, -16), (22.5, -12.8), (-18, -15)]):
    placed = False
    for rt_try in (rt, rt * 1.45, -rt * 1.25):
        x, z = dpos(harb, al, rt_try)
        gy = terrain_h(x, z)
        if gy >= WATER + 0.4 and _road_dist(x, z) >= 10.8:
            placed = True
            break
    if not placed:
        print(f'SKIP container {i}: no dry/clear spot')
        continue
    cbase = _footprint_min_h(x, z, harb['yaw'] + 0.02 * i, 6.1, 2.45) - 0.3
    box_mesh(f'bld_container_{i}', x, cbase + 1.3, z, harb['yaw'] + 0.02 * i, 6.1, 2.6, 2.45, cont_mats[i % 4])
    if i % 2 == 0:
        box_mesh(f'bld_container_top_{i}', x, cbase + 3.9, z, harb['yaw'] + 0.05, 6.1, 2.6, 2.45, cont_mats[(i + 2) % 4])
    add_collider(x, z, 3.0)
for sgn in (-1, 1):
    lx, lz = dpos(harb, -2 + sgn * 7, 16)
    box_mesh('bld_crane_leg', lx, terrain_h(lx, lz) - 0.3 + 4.5, lz, harb['yaw'], 0.7, 9.4, 0.7, METAL)
    add_collider(lx, lz, 1.1)
bx, bz = dpos(harb, -2, 16)
box_mesh('bld_crane_beam', bx, terrain_h(bx, bz) - 0.3 + 9.2, bz, harb['yaw'], 0.85, 0.85, 15.4, METAL)

summ = DEST['Summit Junction']
building('depot', summ, -6, -15, 0, 8, 12, 3.8, WALL_WOOD, ROOF_SLATE, 1.8, 'z')
building('cabin', summ, 7, 14, -0.1, 5, 6.5, 3.0, WALL_CREAM, ROOF_RED, 1.7, 'z')
for i, (al, rt) in enumerate([(-12, -10), (-9, -8), (-13, -6)]):
    placed = False
    for al_try, rt_try in [(al, rt), (al - 14, rt), (al, rt * 1.5), (al - 14, rt * 1.4), (al, -rt * 1.4), (al - 24, rt), (al - 24, rt * 1.4), (al - 14, -rt * 1.3), (al - 34, rt * 1.6), (al, rt * 0.8)]:
        x, z = dpos(summ, al_try, rt_try)
        gy = terrain_h(x, z)
        if gy >= WATER + 0.4 and _road_dist(x, z) >= 10.2:
            placed = True
            break
    if not placed:
        print(f'SKIP gravel {i}: no dry/clear spot')
        continue
    cyl_mesh(f'bld_gravel_{i}', x, gy - 0.35 + 0.9, z, (0, 1, 0), 2.6, 0.25, 1.8, GRAVEL_PILE, 12)
    add_collider(x, z, 2.2)
tank_done = False
for al_try, rt_try in [(-10, 15), (-10, 22), (-24, 16), (-10, -16), (-24, -18)]:
    tx_, tz_ = dpos(summ, al_try, rt_try)
    gy = terrain_h(tx_, tz_)
    if gy >= WATER + 0.4 and _road_dist(tx_, tz_) >= 10.2:
        axis = (-summ['fx'], 0, -summ['fz'])
        cyl_mesh('bld_tank', tx_, gy - 0.3 + 1.5, tz_, axis, 1.25, 1.25, 4.6, METAL, 16)
        add_collider(tx_, tz_, 2.4)
        tank_done = True
        break
if not tank_done:
    print('SKIP tank: no dry/clear spot')

shore = DEST['South Shore']
hut_mats = [WALL_CREAM, CONT_BLUE, WALL_BRICK, TENT_RED, WALL_WOOD]
for i in range(5):
    building(f'beachhut_{i}', shore, -12 + i * 6, -14, 0, 2.6, 3.0, 2.5, hut_mats[i], ROOF_SLATE if i % 2 else ROOF_RED, 1.0, 'x')
px, pz = dpos(shore, 2, 15)
deck_y = WATER + 0.85
box_mesh('bld_pier', px + shore['rx'] * 5, deck_y, pz + shore['rz'] * 5, shore['yaw'], 3.2, 0.3, 15, WALL_WOOD)
for k in range(3):
    qx, qz = dpos(shore, 2 + (k - 1) * 5, 21)
    cyl_mesh('bld_pierpost', qx, deck_y - 1.4, qz, (0, 1, 0), 0.16, 0.16, 2.8, DARK, 8)

vill = DEST['Old Village']
house_specs = [
    (-20, -7, 0.05, WALL_CREAM, ROOF_RED), (-12, 6, -0.08, WALL_BRICK, ROOF_SLATE),
    (-4, -8, 0.12, WALL_WOOD, ROOF_SLATE), (4, 7, 0.0, WALL_CREAM, ROOF_SLATE),
    (12, -7, -0.14, WALL_BRICK, ROOF_RED), (20, 6, 0.3, WALL_WOOD, ROOF_RED),
    (-26, 8, -0.25, WALL_CREAM, ROOF_SLATE), (26, -9, 0.18, WALL_BRICK, ROOF_SLATE),
]
for i, (al, rt, yo, wm, rm) in enumerate(house_specs):
    got = building(f'village_{i}', vill, al, rt, yo, 5.6, 6.8, 3.1, wm, rm, 2.0, 'z')
    if got:
        hx, hz = got
        # chimney
        cx = hx + vill['rx'] * 1.2
        cz = hz + vill['rz'] * 1.2
        box_mesh(f'bld_village_{i}_chim', cx, terrain_h(hx, hz) - 0.45 + 3.1 + 2.2, cz, vill['yaw'] + yo, 0.55, 1.3, 0.55, WALL_BRICK)

min_road = 1e9
for c in COLLIDERS:
    _, dd = terrain_np(np.array([c['x']]), np.array([c['z']]))
    min_road = min(min_road, float(dd[0]) - c['r'])
print(f'buildings colliders: {len(COLLIDERS)}, min clearance to road edge: {min_road:.1f} m')
with open(os.path.join(HERE, 'building_colliders.json'), 'w') as f:
    json.dump(COLLIDERS, f, indent=1)

for o in CREATED:
    o.select_set(True)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_apply=True, export_yup=True,
                          export_materials='EXPORT', export_cameras=False, export_lights=False, use_selection=True)
tris = 0
for o in CREATED:
    if o.type == 'MESH':
        o.data.calc_loop_triangles()
        tris += len(o.data.loop_triangles)
print(f'EXPORTED map -> {OUT} size={os.path.getsize(OUT)} tris={tris} objects={len(CREATED)}')
