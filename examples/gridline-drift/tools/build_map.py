import bpy
import json
import math
import os
import random
import struct
import sys

import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = json.load(open(os.path.join(HERE, 'mapdata.json')))
OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else os.path.join(os.path.dirname(HERE), 'assets', 'map.glb')
WATER = DATA['waterLevel']
TEXDIR = os.path.join(os.path.dirname(HERE), 'assets', 'textures')
RNG = random.Random(1729)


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


def load_img(fname):
    img = bpy.data.images.load(os.path.join(TEXDIR, fname))
    img.pack()
    return img


TINTS = {}

def tex_mat(name, fname, tint=None, rough=0.9, metal=0.0, vcol=False):
    if tint is not None:
        TINTS[name] = tint
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = load_img(fname)
    tex.extension = 'REPEAT'
    tex_out = tex.outputs['Color']
    if tint is not None:
        mix = nt.nodes.new('ShaderNodeMixRGB')
        mix.blend_type = 'MULTIPLY'
        mix.inputs[0].default_value = 1.0
        mix.inputs[1].default_value = (*lin(tint), 1.0)
        nt.links.new(tex_out, mix.inputs[2])
        tex_out = mix.outputs['Color']
    if vcol:
        vc = nt.nodes.new('ShaderNodeVertexColor')
        mix2 = nt.nodes.new('ShaderNodeMixRGB')
        mix2.blend_type = 'MULTIPLY'
        mix2.inputs[0].default_value = 1.0
        nt.links.new(vc.outputs['Color'], mix2.inputs[1])
        nt.links.new(tex_out, mix2.inputs[2])
        nt.links.new(mix2.outputs['Color'], bsdf.inputs['Base Color'])
    else:
        nt.links.new(tex_out, bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    return m


def emit_mat(name, fname, strength=1.8):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = load_img(fname)
    tex.extension = 'REPEAT'
    nt.links.new(tex.outputs['Color'], bsdf.inputs['Emission Color'])
    bsdf.inputs['Emission Strength'].default_value = strength
    bsdf.inputs['Base Color'].default_value = (0.02, 0.02, 0.03, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.4
    return m


def make_mat(name, hexv, rough=0.85, metal=0.0, emit=None, emit_strength=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (*lin(hexv), 1.0)
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    if emit is not None:
        bsdf.inputs['Emission Color'].default_value = (*lin(emit), 1.0)
        bsdf.inputs['Emission Strength'].default_value = emit_strength
    return m


TERRAIN_MAT = tex_mat('terrain_mat', 'detail.png', rough=1.0, vcol=True)
ROAD_MAT = tex_mat('road_mat', 'asphalt_mark.png', rough=0.95)
ROADNET_MAT = tex_mat('roadnet_mat', 'asphalt_plain.png', rough=0.95)
GRAVELROAD_MAT = tex_mat('gravelroad_mat', 'gravel.png', rough=1.0)
DIRT_MAT = tex_mat('dirt_mat', 'dirt.png', rough=1.0)
WALL_CREAM = tex_mat('wall_plaster', 'plaster.png')
WALL_PLASTER_WARM = tex_mat('wall_plaster_warm', 'plaster.png', tint=0xe8d3ac)
WALL_BRICK = tex_mat('wall_brick', 'brick.png')
WALL_STONE = tex_mat('wall_stone', 'stone.png')
WALL_WOOD = tex_mat('wall_wood', 'planks.png')
WOOD_DARK = tex_mat('wood_dark', 'planks.png', tint=0x7d5c3e)
WOOD_PIER = tex_mat('wood_pier', 'planks.png', tint=0xa58a68, rough=1.0)
WALL_CORR = tex_mat('wall_corr', 'corrugated.png', rough=0.6, metal=0.35)
WALL_CORR_BLUE = tex_mat('wall_corr_blue', 'corrugated.png', tint=0x7fa8e0, rough=0.6, metal=0.35)
ROOF_TILE = tex_mat('roof_tile', 'roof_tiles.png', rough=0.85)
ROOF_SHINGLE = tex_mat('roof_shingle', 'roof_shingle.png', rough=0.9)
CANVAS_WHITE = tex_mat('canvas_white', 'canvas_stripe.png', rough=0.95)
CANVAS_RED = tex_mat('canvas_red', 'canvas_stripe.png', tint=0xe08a76, rough=0.95)
CANVAS_BLUE = tex_mat('canvas_blue', 'canvas_stripe.png', tint=0x8fb4e8, rough=0.95)
CANVAS_GREEN = tex_mat('canvas_green', 'canvas_stripe.png', tint=0x9fc48a, rough=0.95)
CANVAS_YELLOW = tex_mat('canvas_yellow', 'canvas_stripe.png', tint=0xecc97e, rough=0.95)
CONT_BLUE = tex_mat('cont_blue', 'corrugated.png', tint=0x2e6fe0, rough=0.55, metal=0.3)
CONT_ORANGE = tex_mat('cont_orange', 'corrugated.png', tint=0xef6f14, rough=0.55, metal=0.3)
CONT_GREEN = tex_mat('cont_green', 'corrugated.png', tint=0x27a344, rough=0.55, metal=0.3)
CONT_RUST = tex_mat('cont_rust', 'corrugated.png', tint=0xa04e26, rough=0.7, metal=0.2)
CONCRETE = tex_mat('concrete', 'plaster.png', tint=0xa8a498, rough=0.95)
GRAVEL_PILE = tex_mat('gravel_pile', 'gravel.png', rough=1.0)
ROCK_MAT = tex_mat('rock_mat', 'detail.png', tint=0x8f9296, rough=1.0)
BUSH_MAT = tex_mat('bush_mat', 'detail.png', tint=0x476b36, rough=1.0)
TRUNK_MAT = tex_mat('trunk_mat', 'bark.png', rough=1.0)
SCREEN_MAT = emit_mat('led_screen_mat', 'led_screen.png', 1.7)
LAMP_MAT = make_mat('lamp_mat', 0xfff2cf, 0.4, 0.0, emit=0xffe9bb, emit_strength=2.2)
GLASS_MAT = make_mat('glass_dark', 0x18222e, 0.12, 0.4)
DOOR_MAT = make_mat('door_wood', 0x4a3423, 0.8)
METAL = make_mat('metal', 0x8f969f, 0.5, 0.6)
METAL_DARK = make_mat('metal_dark', 0x3a4048, 0.55, 0.5)
DARK = make_mat('dark_trim', 0x232830, 0.7)
SPEAKER_MAT = make_mat('speaker_mat', 0x2a2f36, 0.8)
WHITE_PAINT = make_mat('white_paint', 0xf2f0e8, 0.7)
RED_PAINT = make_mat('red_paint', 0xb0483a, 0.7)
BLUE_PAINT = make_mat('blue_paint', 0x2c6bef, 0.7)
YELLOW_PAINT = make_mat('yellow_paint', 0xd9a441, 0.7)
GREEN_PAINT = make_mat('green_paint', 0x3f8a4c, 0.7)
STRAW_MAT = make_mat('straw_mat', 0xc2a35e, 1.0)
TIRE_MAT = make_mat('tire_mat', 0x1c1e22, 0.95)

CREATED = []
COLLIDERS = []


def _finish(name, verts_game, faces, mat, colors=None, uvs=None, smooth_shade=False):
    verts = [(x, -z, y) for x, y, z in verts_game]
    me = bpy.data.meshes.new(name + '_mesh')
    me.from_pydata(verts, [], faces)
    me.update()
    if colors is not None:
        attr = me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='POINT')
        for i, c in enumerate(colors):
            attr.data[i].color = (c[0], c[1], c[2], 1.0)
        for ca in list(me.color_attributes):
            if ca.name != 'Col':
                me.color_attributes.remove(ca)
        try:
            me.color_attributes.active_color = attr
        except Exception:
            pass
    if uvs is not None:
        layer = me.uv_layers.new(name='UVMap')
        for poly in me.polygons:
            for li in poly.loop_indices:
                vi = me.loops[li].vertex_index
                layer.data[li].uv = uvs[vi]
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


def _rot(x, z, yaw):
    c = math.cos(yaw)
    s = math.sin(yaw)
    return (x * c + z * s, -x * s + z * c)


CORNER_SIGNS = [(-1, -1, -1), (1, -1, -1), (1, 1, -1), (-1, 1, -1),
                (-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)]
CUBE_FACES = [(4, 5, 6, 7), (1, 0, 3, 2), (5, 1, 2, 6), (0, 4, 7, 3), (2, 3, 7, 6), (0, 1, 5, 4)]


def prism_mesh(name, cx, cy, cz, yaw, sx, sy, sz, mat, ridge=None, uv_scale=2.2):
    hx, hy, hz = sx / 2, sy / 2, sz / 2
    corners8 = []
    for lx, ly, lz in CORNER_SIGNS:
        px, py, pz = lx, ly, lz
        if ridge == 'x' and ly > 0:
            pz = 0.0
        elif ridge == 'z' and ly > 0:
            px = 0.0
        corners8.append((px, py, pz))
    verts = []
    uvs = []
    faces = []
    slope_x = math.hypot(sy, sz / 2)
    slope_z = math.hypot(sy, sx / 2)
    for fi, face in enumerate(CUBE_FACES):
        base = len(verts)
        for ci in face:
            lx, ly, lz = CORNER_SIGNS[ci]
            px, py, pz = corners8[ci]
            wx, wz = _rot(px * hx, pz * hz, yaw)
            verts.append((cx + wx, cy + py * hy, cz + wz))
            xw, yw, zw = lx * hx, ly * hy, lz * hz
            if fi == 0 or fi == 5:
                if ridge == 'x':
                    u, v = xw, ((ly + 1) / 2) * slope_x
                else:
                    u, v = xw, yw
            elif fi == 2 or fi == 3:
                if ridge == 'z':
                    u, v = zw, ((lx + 1) / 2) * slope_z
                else:
                    u, v = zw, yw
            else:
                u, v = xw, zw
            uvs.append((u / uv_scale, v / uv_scale))
        faces.append(tuple(base + k for k in range(4)))
    return _finish(name, verts, faces, mat, None, uvs, False)


def box_mesh(name, cx, cy, cz, yaw, sx, sy, sz, mat, uv_scale=2.2):
    return prism_mesh(name, cx, cy, cz, yaw, sx, sy, sz, mat, None, uv_scale)


def gable_mesh(name, cx, cy, cz, yaw, sx, sy, sz, mat, ridge='x', uv_scale=2.0):
    return prism_mesh(name, cx, cy, cz, yaw, sx, sy, sz, mat, ridge, uv_scale)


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


SIZE = 2300.0
SEG = 240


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


def skirt_mesh(name, cx, cz, yaw, sx, sz, top_y, mat, uv_scale=3.0):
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
    uvs = []
    cum = 0.0
    dists = [0.0]
    for i in range(1, n):
        dx = per[i][0] - per[i - 1][0]
        dz = per[i][1] - per[i - 1][1]
        cum += math.hypot(dx, dz)
        dists.append(cum)
    for i in range(n):
        uvs.append((dists[i] / uv_scale, (bot[i][1]) / uv_scale))
    for i in range(n):
        uvs.append((dists[i] / uv_scale, top_y / uv_scale))
    return _finish(name, verts, faces, mat, None, uvs, False)


def cyl_mesh(name, cx, cy, cz, axis, r0, r1, length, mat, seg=14, caps=True, uv_scale=2.0):
    ax = Vector(axis).normalized()
    ref = Vector((0, 1, 0)) if abs(ax.y) < 0.9 else Vector((1, 0, 0))
    u = ax.cross(ref).normalized()
    v = ax.cross(u).normalized()
    c = Vector((cx, cy, cz))
    verts = []
    uvs = []
    rings = [(-length / 2, r0), (length / 2, r1)]
    ring_start = []
    for off, r in rings:
        ring_start.append(len(verts))
        for j in range(seg + 1):
            a = 2 * math.pi * j / seg
            p = c + ax * off + (u * math.cos(a) + v * math.sin(a)) * r
            verts.append((p.x, p.y, p.z))
            uvs.append(((j / seg) * (2 * math.pi * max(r, 0.05) / uv_scale), (off + length / 2) / uv_scale))
    faces = []
    for j in range(seg):
        faces.append((ring_start[0] + j, ring_start[1] + j, ring_start[1] + j + 1, ring_start[0] + j + 1))
    if caps:
        cb = len(verts)
        bc = c - ax * (length / 2)
        verts.append(tuple(bc))
        uvs.append((0.0, 0.0))
        tc = len(verts)
        tc_p = c + ax * (length / 2)
        verts.append(tuple(tc_p))
        uvs.append((length / uv_scale, 0.0))
        for j in range(seg):
            faces.append((cb, ring_start[0] + j + 1, ring_start[0] + j))
            faces.append((tc, ring_start[1] + j, ring_start[1] + j + 1))
    return _finish(name, verts, faces, mat, None, uvs, True)


def dome_mesh(name, cx, cy, cz, r, mat, seg=16, uv_scale=2.0):
    verts = []
    uvs = []
    rings = 5
    ring_start = []
    for k in range(rings):
        phi = (k / rings) * (math.pi / 2) * 0.94
        rr = r * math.cos(phi)
        yy = r * math.sin(phi)
        ring_start.append(len(verts))
        for j in range(seg + 1):
            a = 2 * math.pi * j / seg
            verts.append((cx + rr * math.cos(a), cy + yy, cz + rr * math.sin(a)))
            uvs.append(((j / seg) * (2 * math.pi * r / uv_scale), (phi * r) / uv_scale))
    top = len(verts)
    verts.append((cx, cy + r * 0.99, cz))
    uvs.append((0.0, (math.pi / 2 * r) / uv_scale))
    faces = []
    for k in range(rings - 1):
        for j in range(seg):
            faces.append((ring_start[k] + j, ring_start[k + 1] + j, ring_start[k + 1] + j + 1, ring_start[k] + j + 1))
    last = ring_start[-1]
    for j in range(seg):
        faces.append((last + j, top, last + j + 1))
    return _finish(name, verts, faces, mat, None, uvs, True)


def wedge_mesh(name, cx, cy, cz, yaw, length, wid, hgt, mat, uv_scale=2.0):
    hl, hw = length / 2, wid / 2
    local = [(-hl, 0, -hw), (-hl, 0, hw), (hl, 0, 0), (-hl, hgt, -hw), (-hl, hgt, hw), (hl, hgt * 0.7, 0)]
    verts = []
    uvs = []
    for lx, ly, lz in local:
        rx, rz = _rot(lx, lz, yaw)
        verts.append((cx + rx, cy + ly, cz + rz))
        uvs.append(((lx + hl) / uv_scale, (lz + hw) / uv_scale))
    faces = [(0, 2, 1), (3, 4, 5), (0, 3, 5), (0, 5, 2), (1, 2, 5), (1, 5, 4), (0, 1, 4), (0, 4, 3)]
    return _finish(name, verts, faces, mat, None, uvs, False)


def blob_mesh(name, cx, cy, cz, r, squash, mat, seed):
    rng = random.Random(seed)
    seg = 7
    rings = 4
    verts = []
    uvs = []
    jit = {}
    def jitv(key):
        if key not in jit:
            jit[key] = 0.78 + rng.random() * 0.45
        return jit[key]
    top = len(verts)
    verts.append((cx, cy + r * squash, cz))
    uvs.append((0.0, 1.0))
    ring_start = []
    for k in range(1, rings):
        phi = math.pi * k / rings
        rr = r * math.sin(phi)
        yy = r * math.cos(phi) * squash
        ring_start.append(len(verts))
        for j in range(seg):
            a = 2 * math.pi * j / seg
            jr = jitv((k, j))
            verts.append((cx + rr * jr * math.cos(a), cy + yy * (0.85 + jitv((k, j, 9)) * 0.2), cz + rr * jr * math.sin(a)))
            uvs.append(((cx + rr * math.cos(a)) / 1.5, (cz + rr * math.sin(a)) / 1.5))
    bot = len(verts)
    verts.append((cx, cy - r * squash, cz))
    uvs.append((0.0, 0.0))
    faces = []
    r0 = ring_start[0]
    for j in range(seg):
        faces.append((top, r0 + j, r0 + (j + 1) % seg))
    for k in range(rings - 2):
        a0 = ring_start[k]
        b0 = ring_start[k + 1]
        for j in range(seg):
            j2 = (j + 1) % seg
            faces.append((b0 + j, a0 + j, a0 + j2, b0 + j2))
    rl = ring_start[-1]
    for j in range(seg):
        faces.append((rl + (j + 1) % seg, rl + j, bot))
    return _finish(name, verts, faces, mat, None, uvs, True)


def add_collider(cx, cz, r):
    COLLIDERS.append({'x': round(cx, 2), 'z': round(cz, 2), 'r': round(r, 2)})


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
NN2 = 0.5 + 0.5 * np.sin(GX * 0.031 - GZ * 0.017 + 1.3) * np.sin(GX * 0.008 + GZ * 0.043)
C_GRASS = lin(0x4f7d38)
C_GRASS2 = lin(0x6f9a48)
C_DRY = lin(0x8a9a52)
C_DIRT = lin(0x8a7358)
C_ROCK = lin(0x7d7f85)
C_ROCK2 = lin(0x8f8a7e)
C_SAND = lin(0xc9b78d)
C_WET = lin(0x9a8668)
C_BED = lin(0x5f6a58)
C_SNOW = lin(0xeef2f5)
verts = []
cols = []
uvs = []
for iz in range(SEG + 1):
    for ix in range(SEG + 1):
        x = float(GX[iz, ix])
        z = float(GZ[iz, ix])
        y = float(H[iz, ix])
        verts.append((x, y, z))
        uvs.append((x / 9.0, z / 9.0))
        c = lerp3(C_GRASS, C_GRASS2, float(NN[iz, ix]))
        dry = smooth(float(NN2[iz, ix]), 0.55, 0.85) * 0.55
        if y > 4 and y < 95:
            c = lerp3(c, C_DRY, dry)
        sl = float(SLOPE[iz, ix])
        if sl > 0.5:
            rock_c = lerp3(C_ROCK, C_ROCK2, float(NN[iz, ix]))
            c = lerp3(c, rock_c, min(1.0, (sl - 0.5) * 1.7))
        if y > 95:
            snow_t = min(1.0, (y - 95) / 55) * (1 - smooth(sl, 0.75, 1.25) * 0.7)
            c = lerp3(c, C_SNOW, snow_t)
        if y < WATER + 1.7:
            c = lerp3(c, C_SAND, 0.8)
        if y < WATER + 0.45:
            c = lerp3(c, C_WET, 0.55)
        if y < WATER - 0.3:
            bed_t = clamp((WATER - y) / 6.0, 0.0, 1.0)
            c = lerp3(c, C_BED, bed_t * 0.85)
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
_finish('terrain', verts, faces, TERRAIN_MAT, cols, uvs, True)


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


def build_ribbon(road, across, crown_k, lift, surface_mat, main_style):
    rows = resample(road['points'], road['closed'])
    half = across[-1]
    rows_xz = [(r['x'], r['z']) for r in rows]
    cum = [0.0]
    for i in range(1, len(rows_xz)):
        cum.append(cum[-1] + math.hypot(rows_xz[i][0] - rows_xz[i - 1][0], rows_xz[i][1] - rows_xz[i - 1][1]))
    if road['closed'] and len(rows_xz) > 1:
        cum.append(cum[-1] + math.hypot(rows_xz[0][0] - rows_xz[-1][0], rows_xz[0][1] - rows_xz[-1][1]))
    verts = []
    uvs = []
    for ri, row in enumerate(rows):
        v_coord = cum[ri] / 12.0
        for off in across:
            x = row['x'] + row['rx'] * off
            z = row['z'] + row['rz'] * off
            crown = crown_k * max(0.0, 1 - (off / half) ** 2)
            y = row['y'] + crown + lift
            if main_style and abs(off) > 5.6:
                y -= 0.05
            verts.append((x, y, z))
            uvs.append((((off + half) / (2 * half)), v_coord))
    faces = []
    ncol = len(across)
    nrows = len(rows)
    lim = nrows if road['closed'] else nrows - 1
    for i in range(lim):
        a_base = i * ncol
        b_base = ((i + 1) % nrows) * ncol
        for k in range(ncol - 1):
            faces.append((a_base + k, b_base + k, b_base + k + 1, a_base + k + 1))
    _finish('road_' + road['id'], verts, faces, surface_mat, None, uvs, True)
    skirt_off = half + 2.0
    sverts = []
    suv = []
    for ri, row in enumerate(rows):
        edge_y = row['y'] + lift - (0.05 if main_style else 0.0)
        for sgn in (-1, 1):
            ex = row['x'] + row['rx'] * (sgn * half)
            ez = row['z'] + row['rz'] * (sgn * half)
            ox = row['x'] + row['rx'] * (sgn * skirt_off)
            oz = row['z'] + row['rz'] * (sgn * skirt_off)
            oy = float(terrain_np(np.array([ox]), np.array([oz]))[0][0]) - 0.32
            sverts.append((ex, edge_y, ez))
            suv.append((ex / 3.0, ez / 3.0))
            sverts.append((ox, oy, oz))
            suv.append((ox / 3.0, oz / 3.0))
    sfaces = []
    for i in range(lim):
        for sgn_i in range(2):
            gi = lambda r, k: r * 4 + sgn_i * 2 + k
            a0 = gi(i, 0)
            a1 = gi(i, 1)
            b0 = gi((i + 1) % nrows, 0)
            b1 = gi((i + 1) % nrows, 1)
            if sgn_i == 0:
                sfaces.append((a0, b0, b1, a1))
            else:
                sfaces.append((a0, a1, b1, b0))
    _finish('shoulder_' + road['id'], sverts, sfaces, DIRT_MAT, None, suv, True)


road_by_id = {r['id']: r for r in DATA['roads']}
build_ribbon(road_by_id['main'], [-6.2, -4.6, -3.1, -1.6, 0, 1.6, 3.1, 4.6, 6.2], 0.14, 0.0, ROAD_MAT, True)
for j, rid in enumerate(['harbor', 'meadow', 'cedar', 'shore']):
    road = road_by_id[rid]
    mat = GRAVELROAD_MAT if rid == 'cedar' else ROADNET_MAT
    build_ribbon(road, [-6.2, -4.0, -2.0, 0, 2.0, 4.0, 6.2], 0.13, 0.02 * (j + 1), mat, False)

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


def _place(name, d, along, right, yaw, sx, sz, var_cap=None):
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
    best = None
    cap = var_cap if var_cap is not None else 2.5 + 0.9 * min(sx, sz)
    for al, rt in tries:
        if any(abs(al - a2) < 1.0 and abs(rt - r2) < 0.5 for a2, r2 in seen):
            continue
        seen.append((al, rt))
        x, z = dpos(d, al, rt)
        circles = collider_row(x, z, yaw, sx, sz)
        if _footprint_min_h(x, z, yaw, sx, sz) < WATER + 0.35:
            continue
        if not all(_road_dist(cx, cz) >= r + 7.3 for cx, cz, r in circles):
            continue
        hs = [terrain_h(x + rx, z + rz) for lx, lz in [(-sx / 2, -sz / 2), (sx / 2, -sz / 2), (sx / 2, sz / 2), (-sx / 2, sz / 2), (0, 0)] for rx, rz in [_rot(lx, lz, yaw)]]
        var = max(hs) - min(hs)
        if var > cap:
            continue
        if best is None or var < best[0]:
            best = (var, x, z, circles)
        if var < 1.2:
            break
    if best:
        return best[1], best[2], best[3]
    print(f'SKIP {name}: no dry/clear spot')
    return None


def try_spots(d, spots, road_clear=10.5, wet_ok=False):
    for al, rt in spots:
        x, z = dpos(d, al, rt)
        gy = terrain_h(x, z)
        if wet_ok:
            if gy < WATER - 1.2:
                continue
        elif gy < WATER + 0.4:
            continue
        if _road_dist(x, z) >= road_clear:
            return x, z
    return None


def _off(cx, cz, yaw, lx, lz):
    rx, rz = _rot(lx, lz, yaw)
    return (cx + rx, cz + rz)


def add_openings(name, x, z, yaw, sx, sz, base_y, wall_h, door=True, door_w=0.95):
    if door:
        dx, dz = _off(x, z, yaw, -sx * 0.18, sz / 2 + 0.04)
        box_mesh(name + '_door', dx, base_y + 1.02, dz, yaw, door_w, 2.05, 0.1, DOOR_MAT, 1.2)
    wy = base_y + wall_h * 0.58
    for sgn in (-1, 1):
        for lzoff in (-sz * 0.26, sz * 0.26):
            wx, wz = _off(x, z, yaw, sgn * (sx / 2 + 0.04), lzoff)
            box_mesh(name + '_win', wx, wy, wz, yaw, 0.1, 1.05, 0.95, GLASS_MAT, 1.2)
    wx, wz = _off(x, z, yaw, sx * 0.22, -(sz / 2 + 0.04))
    box_mesh(name + '_winb', wx, wy, wz, yaw, 0.95, 1.05, 0.1, GLASS_MAT, 1.2)


def building(name, d, along, right, yaw_off, sx, sz, wall_h, wall_mat, roof_mat, roof_h=1.6, ridge='z', openings=False, door_w=0.95, var_cap=None):
    yaw = d['yaw'] + yaw_off
    got = _place(name, d, along, right, yaw, sx, sz, var_cap)
    if not got:
        return None
    x, z, circles = got
    centre_h = terrain_h(x, z)
    min_h = _footprint_min_h(x, z, yaw, sx, sz)
    skirt_mesh('bld_' + name + '_plinth', x, z, yaw, sx + 0.35, sz + 0.35, centre_h + 0.12, WALL_STONE)
    base = centre_h - 0.85
    wall_base = min_h - 0.6
    box_mesh('bld_' + name + '_walls', x, (wall_base + base + wall_h) / 2, z, yaw, sx, (base + wall_h) - wall_base, sz, wall_mat)
    gable_mesh('bld_' + name + '_roof', x, base + wall_h + roof_h / 2, z, yaw, sx + 0.5, roof_h, sz + 0.5, roof_mat, ridge)
    if openings:
        add_openings('bld_' + name, x, z, yaw, sx, sz, base, wall_h, True, door_w)
    for cx, cz, r in circles:
        add_collider(cx, cz, r)
    return (x, z, centre_h)


def tent(name, d, along, right, yaw_off, sx, sz, h, mat):
    yaw = d['yaw'] + yaw_off
    got = _place(name, d, along, right, yaw, sx, sz, 4.5 + 1.2 * min(sx, sz))
    if not got:
        return None
    x, z, circles = got
    base = _footprint_min_h(x, z, yaw, sx, sz) - 0.3
    skirt_mesh('bld_' + name + '_skirt', x, z, yaw, sx, sz, base + 0.9, mat)
    gable_mesh('bld_' + name, x, base + 0.85 + h / 2, z, yaw, sx, h, sz, mat, 'x', 1.6)
    for cx, cz, r in circles:
        add_collider(cx, cz, r)
    return (x, z)


def pole_lamp(name, x, z, h=5.2):
    gy = terrain_h(x, z)
    cyl_mesh(name + '_pole', x, gy - 0.2 + h / 2, z, (0, 1, 0), 0.09, 0.09, h, METAL_DARK, 8)
    box_mesh(name + '_head', x, gy - 0.2 + h + 0.12, z, RNG.random() * 6.28, 0.75, 0.22, 0.34, LAMP_MAT, 1.0)
    add_collider(x, z, 0.45)


fest = DEST['Festival']
sx_, sz_ = dpos(fest, -3, -18)
gy = terrain_h(sx_, sz_)
skirt_mesh('bld_stage_plinth', sx_, sz_, fest['yaw'], 14.35, 7.35, gy + 0.25, CONCRETE)
box_mesh('bld_stage_floor', sx_, gy - 0.2 + 0.6, sz_, fest['yaw'], 14, 1.2, 7, DARK)
box_mesh('bld_stage_back', sx_ - fest['rx'] * 3.2, gy - 0.2 + 2.9, sz_ - fest['rz'] * 3.2, fest['yaw'], 14, 5.8, 0.5, DARK)
scr_x = sx_ - fest['rx'] * 2.85
scr_z = sz_ - fest['rz'] * 2.85
box_mesh('bld_stage_screen', scr_x, gy - 0.2 + 3.1, scr_z, fest['yaw'], 9.5, 3.4, 0.18, SCREEN_MAT, 3.0)
for sgn in (-1, 1):
    for r_off in (-20.6, -15.4):
        px_, pz_ = dpos(fest, -3 + sgn * 7.4, r_off)
        box_mesh('bld_stage_post', px_, gy - 0.2 + 3.4, pz_, fest['yaw'], 0.32, 7.2, 0.32, METAL_DARK)
    tpx, tpz = dpos(fest, -3 + sgn * 7.4, -18)
    box_mesh('bld_stage_beam', tpx, gy - 0.2 + 6.9, tpz, fest['yaw'], 0.3, 0.3, 5.6, METAL_DARK)
    spx, spz = dpos(fest, -3 + sgn * 6.0, -13.4)
    sgy = terrain_h(spx, spz)
    box_mesh('bld_stage_spk', spx, sgy - 0.2 + 0.85, spz, fest['yaw'], 1.3, 1.7, 1.2, DARK)
    box_mesh('bld_stage_spk2', spx, sgy - 0.2 + 2.5, spz, fest['yaw'], 1.3, 1.6, 1.2, DARK)
    fpx = spx + fest['rx'] * 0.62
    fpz = spz + fest['rz'] * 0.62
    box_mesh('bld_stage_spkf', fpx, sgy - 0.2 + 1.68, fpz, fest['yaw'], 1.1, 3.0, 0.08, SPEAKER_MAT)
    add_collider(spx, spz, 1.1)
box_mesh('bld_stage_canopy', sx_, gy - 0.2 + 7.15, sz_, fest['yaw'], 15.0, 0.22, 8.2, METAL_DARK)
for _cx, _cz, _r in collider_row(sx_, sz_, fest['yaw'], 14, 7):
    add_collider(_cx, _cz, _r)
bar_x, bar_z = dpos(fest, -3, -10.8)
box_mesh('bld_stage_barrier', bar_x, terrain_h(bar_x, bar_z) - 0.1 + 0.55, bar_z, fest['yaw'], 13, 1.1, 0.22, METAL)
add_collider(bar_x, bar_z, 1.2)
for i, (al, rt) in enumerate([(-16, 14), (-7, 15), (3, 14), (12, 15), (20, 14), (-12, -13), (8, -14), (17, -13)]):
    tmat = [CANVAS_RED, CANVAS_WHITE, CANVAS_BLUE][i % 3]
    got = tent(f'festtent_{i}', fest, al, rt, 0.15 * ((i % 3) - 1), 4.2, 5.4, 2.7, tmat)
    if got:
        tx, tz = got
        fx_, fz_ = _off(tx, tz, fest['yaw'], 2.4, 3.0)
        fgy = terrain_h(fx_, fz_)
        cyl_mesh(f'bld_flagpole_{i}', fx_, fgy - 0.1 + 1.8, fz_, (0, 1, 0), 0.045, 0.045, 3.6, METAL, 6)
        box_mesh(f'bld_flag_{i}', fx_ + 0.28, fgy - 0.1 + 3.3, fz_, fest['yaw'] + 0.4 * ((i % 3) - 1), 0.62, 0.38, 0.04, [RED_PAINT, BLUE_PAINT, YELLOW_PAINT][i % 3], 1.0)
for i, (al, rt) in enumerate([(24, 12), (-20, 12)]):
    got = try_spots(fest, [(al, rt), (al, rt * 1.4), (al - 10, -rt), (al + 12, rt * 1.2)])
    if not got:
        print(f'SKIP truck {i}')
        continue
    tx, tz = got
    tgy = terrain_h(tx, tz)
    yaw = fest['yaw'] + 0.12 * (i - 0.5)
    axx, axz = _off(tx, tz, yaw, -0.4, 0)
    box_mesh(f'bld_truck_body_{i}', axx, tgy - 0.2 + 1.7, axz, yaw, 4.2, 2.0, 2.0, CANVAS_WHITE if i else CANVAS_YELLOW, 1.8)
    cbx, cbz = _off(tx, tz, yaw, 2.6, 0)
    box_mesh(f'bld_truck_cab_{i}', cbx, tgy - 0.2 + 1.15, cbz, yaw, 1.6, 1.15, 1.9, METAL_DARK, 1.8)
    awx, awz = _off(tx, tz, yaw, -0.4, 1.45)
    box_mesh(f'bld_truck_awn_{i}', awx, tgy - 0.2 + 2.5, awz, yaw, 4.4, 0.08, 1.1, CANVAS_RED, 1.8)
    for wx_, wz_ in [(-1.6, 1.0), (2.4, 1.0), (-1.6, -1.0), (2.4, -1.0)]:
        wpx, wpz = _off(tx, tz, yaw, wx_, wz_)
        axis_r = _rot(0, 1, yaw)
        cyl_mesh(f'bld_truck_wh_{i}', wpx, terrain_h(wpx, wpz) - 0.2 + 0.38, wpz, (axis_r[0], 0, axis_r[1]), 0.38, 0.38, 0.24, TIRE_MAT, 12)
    add_collider(tx, tz, 2.6)
for i, (al, rt) in enumerate([(-13, -11), (7, -11.5), (14, 11)]):
    got = try_spots(fest, [(al, rt), (al, rt * 1.35)])
    if not got:
        continue
    tx, tz = got
    tgy = terrain_h(tx, tz)
    for k in range(3):
        cyl_mesh(f'bld_tires_{i}_{k}', tx, tgy - 0.15 + 0.13 + k * 0.26, tz, (0, 1, 0), 0.37, 0.37, 0.24, TIRE_MAT, 14)
    add_collider(tx, tz, 0.65)
for i, (al, rt) in enumerate([(-18, -6), (12, -6), (-18, 7), (12, 7)]):
    got = try_spots(fest, [(al, rt)], road_clear=9.5)
    if got:
        pole_lamp(f'bld_flamp_{i}', got[0], got[1], 5.6)

harb = DEST['Harbor Junction']
building('harbor_shed_a', harb, -9, -16, 0, 11, 24, 4.6, WALL_CORR, ROOF_SHINGLE, 2.2, 'z', openings=True, door_w=3.4)
building('harbor_shed_b', harb, 16, 20, 0.04, 10, 20, 4.2, WALL_BRICK, ROOF_SHINGLE, 2.0, 'z', openings=True, door_w=3.0)
cont_mats = [CONT_BLUE, CONT_ORANGE, CONT_GREEN, CONT_RUST]
for i, (al, rt) in enumerate([(16, -16), (16, -12.8), (22.5, -16), (22.5, -12.8), (-18, -15)]):
    got = try_spots(harb, [(al, rt), (al, rt * 1.45), (al, -rt * 1.25)])
    if not got:
        print(f'SKIP container {i}: no dry/clear spot')
        continue
    x, z = got
    yaw = harb['yaw'] + 0.02 * i
    cbase = _footprint_min_h(x, z, yaw, 6.1, 2.45) - 0.3
    box_mesh(f'bld_container_{i}', x, cbase + 1.3, z, yaw, 6.1, 2.6, 2.45, cont_mats[i % 4], 1.6)
    if i % 2 == 0:
        box_mesh(f'bld_container_top_{i}', x, cbase + 3.9, z, harb['yaw'] + 0.05, 6.1, 2.6, 2.45, cont_mats[(i + 2) % 4], 1.6)
    add_collider(x, z, 3.0)
for i in range(3):
    got = try_spots(harb, [(-17 + i * 3.6, -21), (-20 + i * 3.6, -19), (-14 + i * 3.6, -23)])
    if not got:
        print(f'SKIP silo {i}')
        continue
    x, z = got
    gy = terrain_h(x, z)
    cyl_mesh(f'bld_silo_{i}', x, gy - 0.3 + 3.4, z, (0, 1, 0), 1.55, 1.55, 6.8, WALL_CORR_BLUE, 18, True, 2.6)
    cyl_mesh(f'bld_silo_top_{i}', x, gy - 0.3 + 7.4, z, (0, 1, 0), 1.6, 0.15, 1.4, METAL_DARK, 18)
    add_collider(x, z, 1.95)
crane_c = try_spots(harb, [(-2, 16), (-2, 19), (-8, 16)])
if crane_c:
    ccx, ccz = crane_c
    cgy = terrain_h(ccx, ccz)
    for sa in (-1, 1):
        for sr in (-1, 1):
            lx, lz = dpos(harb, -2 + sa * 5.5, 16 + sr * 4.2)
            box_mesh('bld_crane_leg', lx, terrain_h(lx, lz) - 0.3 + 4.6, lz, harb['yaw'], 0.65, 9.6, 0.65, METAL_DARK, 1.5)
            add_collider(lx, lz, 0.7)
    for sa in (-1, 1):
        bx, bz = dpos(harb, -2 + sa * 5.5, 16)
        box_mesh('bld_crane_side', bx, cgy - 0.3 + 9.5, bz, harb['yaw'], 0.55, 0.7, 9.6, METAL_DARK, 1.5)
    bx, bz = dpos(harb, -2, 16)
    box_mesh('bld_crane_girder', bx, cgy - 0.3 + 9.5, bz, harb['yaw'], 11.6, 0.6, 0.55, METAL_DARK, 1.5)
    box_mesh('bld_crane_trolley', bx, cgy - 0.3 + 9.0, bz, harb['yaw'], 1.6, 0.7, 1.4, METAL, 1.5)
    cyl_mesh('bld_crane_cable', bx, cgy - 0.3 + 6.4, bz, (0, 1, 0), 0.05, 0.05, 4.6, DARK, 6)
    box_mesh('bld_crane_load', bx, cgy - 0.3 + 3.2, bz, harb['yaw'] + 0.03, 6.1, 2.6, 2.45, CONT_BLUE, 1.6)
    add_collider(bx, bz, 1.4)
for i in range(6):
    got = try_spots(harb, [(-14 + RNG.random() * 30 - 15, -11 + RNG.choice([-1, 1]) * RNG.random() * 6), (10, 13), (-20, 12)])
    if not got:
        continue
    x, z = got
    gy = terrain_h(x, z)
    yaw = RNG.random() * 3.14
    box_mesh(f'bld_crate_{i}a', x, gy - 0.2 + 0.5, z, yaw, 1.0, 1.0, 1.0, WALL_WOOD, 1.2)
    if i % 2 == 0:
        box_mesh(f'bld_crate_{i}b', x + 0.15, gy - 0.2 + 1.5, z, yaw + 0.2, 0.85, 1.0, 0.85, WOOD_PIER, 1.2)
    add_collider(x, z, 0.85)
for i in range(8):
    got = try_spots(harb, [(-10 + RNG.random() * 24, 12 + RNG.random() * 8 - 4), (14, -10), (-24, -8)])
    if not got:
        continue
    x, z = got
    gy = terrain_h(x, z)
    cyl_mesh(f'bld_barrel_{i}', x, gy - 0.15 + 0.45, z, (0, 1, 0), 0.3, 0.3, 0.9, [CONT_BLUE, CONT_RUST, METAL][i % 3], 12)
    add_collider(x, z, 0.5)
for i, (al, rt) in enumerate([(-14, 8), (6, -8), (18, 6)]):
    got = try_spots(harb, [(al, rt)], road_clear=9.5)
    if got:
        pole_lamp(f'bld_hlamp_{i}', got[0], got[1], 5.6)

summ = DEST['Summit Junction']
building('depot', summ, -6, -15, 0, 8, 12, 3.8, WALL_WOOD, ROOF_SHINGLE, 1.8, 'z', openings=True)
building('cabin', summ, 7, 14, -0.1, 5, 6.5, 3.0, WALL_CREAM, ROOF_TILE, 1.7, 'z', openings=True)
obs = _place('summit_obs', summ, -16, -18, summ['yaw'], 4.8, 4.8)
if obs:
    ox, oz, circles = obs
    ogy = terrain_h(ox, oz)
    cyl_mesh('bld_obs_base', ox, ogy - 0.3 + 0.85, oz, (0, 1, 0), 2.3, 2.15, 1.7, WALL_STONE, 18, True, 2.0)
    dome_mesh('bld_obs_dome', ox, ogy - 0.3 + 1.7, oz, 2.35, WHITE_PAINT, 18)
    slit_x, slit_z = _off(ox, oz, summ['yaw'], 0, 2.1)
    box_mesh('bld_obs_slit', slit_x, ogy - 0.3 + 3.1, slit_z, summ['yaw'], 0.7, 1.5, 0.3, DARK, 1.2)
    for cx, cz, r in circles:
        add_collider(cx, cz, r)
mast = _place('summit_mast', summ, 2, -16, summ['yaw'], 1.2, 1.2)
if mast:
    mx, mz, circles = mast
    mgy = terrain_h(mx, mz)
    cyl_mesh('bld_mast_pole', mx, mgy - 0.2 + 4.0, mz, (0, 1, 0), 0.09, 0.06, 8.0, METAL, 8)
    box_mesh('bld_mast_arm1', mx, mgy - 0.2 + 7.3, mz, summ['yaw'], 1.9, 0.09, 0.09, METAL, 1.0)
    box_mesh('bld_mast_arm2', mx, mgy - 0.2 + 6.8, mz, summ['yaw'] + 1.1, 1.4, 0.09, 0.09, METAL, 1.0)
    for k in range(3):
        cxx, czz = _off(mx, mz, summ['yaw'] + k * 2.1, 0.42, 0)
        box_mesh(f'bld_mast_cup_{k}', cxx, mgy - 0.2 + 8.05, czz, summ['yaw'] + k * 2.1, 0.22, 0.16, 0.22, WHITE_PAINT, 1.0)
    box_mesh('bld_mast_box', mx, mgy - 0.2 + 1.1, mz, summ['yaw'], 0.7, 1.3, 0.4, METAL_DARK, 1.2)
    for cx, cz, r in circles:
        add_collider(cx, cz, r)
sign_got = try_spots(summ, [(18, -8), (18, -11), (24, -8), (-26, 9)], road_clear=8.6)
if sign_got:
    sgx, sgz = sign_got
    sgy = terrain_h(sgx, sgz)
    yaw = summ['yaw']
    for so in (-0.8, 0.8):
        px_, pz_ = _off(sgx, sgz, yaw, so, 0)
        box_mesh('bld_sign_post', px_, terrain_h(px_, pz_) - 0.15 + 0.9, pz_, yaw, 0.12, 1.8, 0.12, WOOD_DARK, 1.2)
    box_mesh('bld_sign_board', sgx, sgy - 0.15 + 1.55, sgz, yaw, 2.3, 0.85, 0.1, WOOD_DARK, 1.2)
    box_mesh('bld_sign_face', sgx + summ['rx'] * 0.07, sgy - 0.15 + 1.55, sgz + summ['rz'] * 0.07, yaw, 2.05, 0.62, 0.05, WHITE_PAINT, 1.2)
    add_collider(sgx, sgz, 0.8)
for i, (al, rt) in enumerate([(-12, -10), (-9, -8), (-13, -6)]):
    got = try_spots(summ, [(al, rt), (al - 14, rt), (al, rt * 1.5), (al - 14, rt * 1.4), (al, -rt * 1.4), (al - 24, rt), (al - 24, rt * 1.4), (al - 14, -rt * 1.3), (al - 34, rt * 1.6), (al, rt * 0.8)], road_clear=10.2)
    if not got:
        print(f'SKIP gravel {i}: no dry/clear spot')
        continue
    x, z = got
    gy = terrain_h(x, z)
    cyl_mesh(f'bld_gravel_{i}', x, gy - 0.35 + 0.9, z, (0, 1, 0), 2.6, 0.25, 1.8, GRAVEL_PILE, 12, True, 1.4)
    add_collider(x, z, 2.2)
tank_got = try_spots(summ, [(-10, 15), (-10, 22), (-24, 16), (-10, -16), (-24, -18)], road_clear=10.2)
if tank_got:
    tx_, tz_ = tank_got
    gy = terrain_h(tx_, tz_)
    axis = (-summ['fx'], 0, -summ['fz'])
    cyl_mesh('bld_tank', tx_, gy - 0.3 + 1.5, tz_, axis, 1.25, 1.25, 4.6, METAL, 16, True, 2.2)
    add_collider(tx_, tz_, 2.4)
else:
    print('SKIP tank: no dry/clear spot')

shore = DEST['South Shore']
hut_mats = [CANVAS_WHITE, CANVAS_BLUE, CANVAS_RED, CANVAS_YELLOW, CANVAS_GREEN]
for i in range(5):
    building(f'beachhut_{i}', shore, -12 + i * 6, -14, 0, 2.6, 3.0, 2.5, hut_mats[i], ROOF_SHINGLE if i % 2 else ROOF_TILE, 1.0, 'x', openings=True, door_w=0.8)
lh = _place('lighthouse', shore, 14, -18, shore['yaw'], 5.2, 5.2, 12)
if lh:
    lx, lz, circles = lh
    lgy = terrain_h(lx, lz)
    lh_min = _footprint_min_h(lx, lz, shore['yaw'], 5.2, 5.2)
    cyl_mesh('bld_lh_base', lx, lh_min + 0.7, lz, (0, 1, 0), 2.7, 2.3, 2.2, ROCK_MAT, 14, True, 2.0)
    bands = [(WHITE_PAINT, 1.55, 1.45, 2.6), (RED_PAINT, 1.42, 1.34, 1.9), (WHITE_PAINT, 1.32, 1.24, 2.3), (RED_PAINT, 1.22, 1.16, 1.5)]
    by = lh_min + 1.8
    for bi, (bm, r0, r1, bh) in enumerate(bands):
        cyl_mesh(f'bld_lh_band_{bi}', lx, by + bh / 2, lz, (0, 1, 0), r0, r1, bh, bm, 18, True, 2.4)
        by += bh
    cyl_mesh('bld_lh_gallery', lx, by + 0.14, lz, (0, 1, 0), 1.75, 1.75, 0.28, METAL_DARK, 18)
    cyl_mesh('bld_lh_lamp', lx, by + 0.85, lz, (0, 1, 0), 0.95, 0.95, 1.15, GLASS_MAT, 12)
    cyl_mesh('bld_lh_core', lx, by + 0.85, lz, (0, 1, 0), 0.45, 0.45, 0.8, LAMP_MAT, 10)
    cyl_mesh('bld_lh_cap', lx, by + 1.65, lz, (0, 1, 0), 1.3, 0.12, 0.9, METAL_DARK, 18)
    for cx, cz, r in circles:
        add_collider(cx, cz, r)
px, pz = dpos(shore, 2, 15)
deck_y = WATER + 0.85
box_mesh('bld_pier', px + shore['rx'] * 5, deck_y, pz + shore['rz'] * 5, shore['yaw'], 3.2, 0.3, 15, WOOD_PIER, 2.0)
for k in range(6):
    for so in (-1.4, 1.4):
        qx, qz = dpos(shore, 2 + so, 15 + (k - 2) * 3.4 + (5 if k >= 3 else 0))
        cyl_mesh('bld_pierpost', qx, deck_y - 1.5, qz, (0, 1, 0), 0.15, 0.15, 3.0, TRUNK_MAT, 8, True, 1.2)
add_collider(px + shore['rx'] * 5, pz + shore['rz'] * 5, 1.8)
for i, (al, rt, bm_) in enumerate([(20, 16, BLUE_PAINT), (26, 10, RED_PAINT)]):
    got = try_spots(shore, [(al, rt), (al + 4, rt + 3), (al - 5, rt)], road_clear=8.5, wet_ok=True)
    if not got:
        print(f'SKIP boat {i}')
        continue
    bx_, bz_ = got
    yaw = shore['yaw'] + 0.35 * (i - 0.5)
    wedge_mesh(f'bld_boat_hull_{i}', bx_, WATER - 0.45, bz_, yaw, 4.2, 1.7, 0.95, bm_, 1.6)
    cbx, cbz = _off(bx_, bz_, yaw, -0.5, 0)
    box_mesh(f'bld_boat_cab_{i}', cbx, WATER + 0.55, cbz, yaw, 1.5, 1.05, 1.25, WHITE_PAINT, 1.4)
    mpx, mpz = _off(bx_, bz_, yaw, 0.9, 0)
    cyl_mesh(f'bld_boat_mast_{i}', mpx, WATER + 1.5, mpz, (0, 1, 0), 0.05, 0.04, 3.0, WOOD_DARK, 8)
    add_collider(bx_, bz_, 1.9)
for i, (al, rt) in enumerate([(-9, -8), (-3, -9), (4, -8), (9, -10)]):
    got = try_spots(shore, [(al, rt), (al + 2, rt - 2)], road_clear=8.5)
    if not got:
        continue
    ux, uz = got
    ugy = terrain_h(ux, uz)
    cyl_mesh(f'bld_umb_pole_{i}', ux, ugy - 0.1 + 1.1, uz, (0, 1, 0), 0.035, 0.035, 2.2, METAL, 6)
    cyl_mesh(f'bld_umb_top_{i}', ux, ugy - 0.1 + 2.15, uz, (0, 1, 0), 1.35, 0.06, 0.55, [CANVAS_RED, CANVAS_BLUE, CANVAS_YELLOW, CANVAS_GREEN][i % 4], 12, True, 1.8)
lg = _place('lifeguard', shore, -18, -9, shore['yaw'], 2.6, 2.6)
if lg:
    gx, gz, circles = lg
    ggy = terrain_h(gx, gz)
    for sox in (-0.85, 0.85):
        for soz in (-0.85, 0.85):
            lx2, lz2 = _off(gx, gz, shore['yaw'], sox, soz)
            cyl_mesh('bld_lg_leg', lx2, ggy - 0.2 + 1.5, lz2, (0, 1, 0), 0.09, 0.09, 3.0, WOOD_PIER, 7, True, 1.4)
    box_mesh('bld_lg_deck', gx, ggy - 0.2 + 3.05, gz, shore['yaw'], 2.3, 0.18, 2.3, WOOD_PIER, 1.6)
    box_mesh('bld_lg_cab', gx, ggy - 0.2 + 3.85, gz, shore['yaw'], 1.9, 1.5, 1.9, RED_PAINT, 1.6)
    gable_mesh('bld_lg_roof', gx, ggy - 0.2 + 5.05, gz, shore['yaw'], 2.3, 0.9, 2.3, WHITE_PAINT, 'x', 1.6)
    for cx, cz, r in circles:
        add_collider(cx, cz, r)

vill = DEST['Old Village']
house_specs = [
    (-20, -7, 0.05, WALL_STONE, ROOF_TILE), (-12, 6, -0.08, WALL_BRICK, ROOF_SHINGLE),
    (-4, -8, 0.12, WALL_WOOD, ROOF_SHINGLE), (4, 7, 0.0, WALL_PLASTER_WARM, ROOF_SHINGLE),
    (12, -7, -0.14, WALL_STONE, ROOF_TILE), (20, 6, 0.3, WALL_WOOD, ROOF_TILE),
    (-26, 8, -0.25, WALL_CREAM, ROOF_SHINGLE), (26, -9, 0.18, WALL_BRICK, ROOF_SHINGLE),
]
for i, (al, rt, yo, wm, rm) in enumerate(house_specs):
    got = building(f'village_{i}', vill, al, rt, yo, 5.2, 6.2, 3.1, wm, rm, 2.0, 'z', openings=True, var_cap=12)
    if got:
        hx, hz, hch = got
        cx = hx + vill['rx'] * 1.2
        cz = hz + vill['rz'] * 1.2
        box_mesh(f'bld_village_{i}_chim', cx, hch - 0.85 + 3.1 + 2.0 - 0.35, cz, vill['yaw'] + yo, 0.55, 1.5, 0.55, WALL_BRICK, 1.4)
ch = try_spots(vill, [(2, -11), (6, -12), (-6, -11), (2, 11), (8, 12), (-8, 12)], road_clear=11)
if ch:
    cx, cz = ch
    circles = collider_row(cx, cz, vill['yaw'], 3.6, 3.6)
    cgy = terrain_h(cx, cz)
    skirt_mesh('bld_church_plinth', cx, cz, vill['yaw'], 3.95, 3.95, cgy + 0.12, CONCRETE)
    ch_min = _footprint_min_h(cx, cz, vill['yaw'], 3.4, 3.4) - 0.6
    ch_top = cgy - 0.85 + 8.8
    box_mesh('bld_church_tower', cx, (ch_min + ch_top) / 2, cz, vill['yaw'], 3.4, ch_top - ch_min, 3.4, WALL_STONE, 2.2)
    cyl_mesh('bld_church_cap', cx, cgy - 0.85 + 8.8 + 1.3, cz, (0, 1, 0), 2.65, 0.08, 2.6, ROOF_SHINGLE, 4, True, 2.0)
    box_mesh('bld_church_cross_v', cx, cgy - 0.85 + 10.6, cz, vill['yaw'], 0.12, 1.1, 0.12, YELLOW_PAINT, 1.0)
    box_mesh('bld_church_cross_h', cx, cgy - 0.85 + 10.75, cz, vill['yaw'], 0.7, 0.12, 0.12, YELLOW_PAINT, 1.0)
    for so in (-1, 1):
        wx, wz = _off(cx, cz, vill['yaw'], 0, so * 1.74)
        box_mesh('bld_church_win', wx, cgy - 0.85 + 6.4, wz, vill['yaw'], 0.85, 1.9, 0.1, GLASS_MAT, 1.2)
    wx, wz = _off(cx, cz, vill['yaw'], 1.74, 0)
    box_mesh('bld_church_door', wx, cgy - 0.85 + 1.25, wz, vill['yaw'], 0.1, 2.5, 1.2, DOOR_MAT, 1.2)
    for ccx, ccz, r in circles:
        add_collider(ccx, ccz, r)
wl = try_spots(vill, [(6, -12), (8, -11), (4, -13)])
if wl:
    wx_, wz_ = wl
    wgy = terrain_h(wx_, wz_)
    cyl_mesh('bld_well_ring', wx_, wgy - 0.2 + 0.45, wz_, (0, 1, 0), 0.95, 0.85, 0.9, WALL_STONE, 12, True, 1.6)
    for so in (-0.8, 0.8):
        pxx, pzz = _off(wx_, wz_, vill['yaw'], so, 0)
        box_mesh('bld_well_post', pxx, terrain_h(pxx, pzz) - 0.1 + 0.95, pzz, vill['yaw'], 0.14, 1.9, 0.14, WOOD_DARK, 1.4)
    gable_mesh('bld_well_roof', wx_, wgy - 0.2 + 2.05, wz_, vill['yaw'], 2.1, 0.65, 1.5, ROOF_TILE, 'x', 1.4)
    add_collider(wx_, wz_, 1.2)
for i in range(3):
    got = try_spots(vill, [(13 + i * 4.5, 10.5), (15 + i * 4.5, 9.5)])
    if not got:
        continue
    mx, mz = got
    mgy = terrain_h(mx, mz)
    yaw = vill['yaw'] + 0.15 * (i - 1)
    for sox in (-1.5, 1.5):
        for soz in (-0.8, 0.8):
            pxx, pzz = _off(mx, mz, yaw, sox, soz)
            cyl_mesh(f'bld_stall_post_{i}', pxx, terrain_h(pxx, pzz) - 0.1 + 1.05, pzz, (0, 1, 0), 0.06, 0.06, 2.1, WOOD_DARK, 6, True, 1.2)
    box_mesh(f'bld_stall_top_{i}', mx, mgy - 0.15 + 2.2, mz, yaw, 3.6, 0.08, 2.2, [CANVAS_RED, CANVAS_WHITE, CANVAS_BLUE][i % 3], 1.8)
    box_mesh(f'bld_stall_box_{i}', mx, mgy - 0.15 + 0.45, mz, yaw, 2.6, 0.9, 1.2, WALL_WOOD, 1.4)
    add_collider(mx, mz, 1.7)
for seg_i, a0 in enumerate(range(-24, 24, 8)):
    for k in range(5):
        al = a0 + k * 2.0
        fx_, fz_ = dpos(vill, al, -10.5)
        fgy = terrain_h(fx_, fz_)
        if fgy < WATER + 0.5:
            continue
        box_mesh('bld_fence_post', fx_, fgy - 0.05 + 0.5, fz_, vill['yaw'], 0.13, 1.0, 0.13, TRUNK_MAT, 1.2)
        add_collider(fx_, fz_, 0.32)
    mx2, mz2 = dpos(vill, a0 + 4, -10.5)
    my2 = terrain_h(mx2, mz2)
    if my2 >= WATER + 0.5:
        box_mesh('bld_fence_rail', mx2, my2 - 0.05 + 0.82, mz2, vill['yaw'], 8.2, 0.09, 0.06, WOOD_PIER, 1.6)
        box_mesh('bld_fence_rail2', mx2, my2 - 0.05 + 0.45, mz2, vill['yaw'], 8.2, 0.09, 0.06, WOOD_PIER, 1.6)
for i, (al, rt) in enumerate([(-16, 11), (10, -12), (22, 11), (-2, 12)]):
    got = try_spots(vill, [(al, rt), (al - 4, rt)])
    if not got:
        continue
    hx_, hz_ = got
    axis_a = (vill['fx'], 0, vill['fz'])
    yaw_r = vill['yaw'] + 0.4 * i
    axis_a = (-math.sin(yaw_r), 0, math.cos(yaw_r))
    cyl_mesh(f'bld_hay_{i}', hx_, terrain_h(hx_, hz_) - 0.15 + 0.68, hz_, axis_a, 0.68, 0.68, 1.15, STRAW_MAT, 12)
    add_collider(hx_, hz_, 1.0)

SITE_RADII = {'Festival': 44, 'Harbor Junction': 38, 'Summit Junction': 55, 'South Shore': 30, 'Old Village': 44}
site_pts = [(DEST[n]['x'], DEST[n]['z'], r) for n, r in SITE_RADII.items()]


def near_site(x, z, extra=4):
    return any(math.hypot(x - sx, z - sz) < r + extra for sx, sz, r in site_pts)


placed_rocks = 0
tries = 0
while placed_rocks < 300 and tries < 6000:
    tries += 1
    ang = RNG.random() * math.pi * 2
    rad = math.sqrt(RNG.random()) * 1040
    x = math.cos(ang) * rad
    z = math.sin(ang) * rad
    y = terrain_h(x, z)
    if y < WATER + 0.15 or y > 135:
        continue
    if _road_dist(x, z) < 11 or near_site(x, z):
        continue
    r = 0.55 + RNG.random() ** 2 * 1.9
    blob_mesh(f'rock_{placed_rocks}', x, y - r * 0.35, z, r, 0.62 + RNG.random() * 0.3, ROCK_MAT, 4000 + placed_rocks)
    placed_rocks += 1
placed_bushes = 0
tries = 0
while placed_bushes < 420 and tries < 9000:
    tries += 1
    ang = RNG.random() * math.pi * 2
    rad = math.sqrt(RNG.random()) * 1030
    x = math.cos(ang) * rad
    z = math.sin(ang) * rad
    y = terrain_h(x, z)
    if y < WATER + 0.3 or y > 110:
        continue
    if _road_dist(x, z) < 10.5 or near_site(x, z):
        continue
    r = 0.55 + RNG.random() * 0.95
    blob_mesh(f'bush_{placed_bushes}', x, y + r * 0.12, z, r, 0.72, BUSH_MAT, 9000 + placed_bushes)
    placed_bushes += 1
print(f'dressing: rocks={placed_rocks} bushes={placed_bushes}')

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


def _fix_color_attrs(path):
    data = open(path, 'rb').read()
    jlen = struct.unpack_from('<I', data, 12)[0]
    j = json.loads(data[20:20 + jlen])
    bin_data = data[20 + jlen:]
    changed = False
    for mesh in j.get('meshes', []):
        for prim in mesh.get('primitives', []):
            attrs = prim.get('attributes', {})
            if 'COLOR_1' in attrs:
                attrs['COLOR_0'] = attrs.pop('COLOR_1')
                changed = True
    if not changed:
        return
    meta = json.dumps(j, separators=(',', ':')).encode()
    meta += b' ' * (-len(meta) % 4)
    total = 20 + len(meta) + len(bin_data)
    with open(path, 'wb') as f:
        f.write(struct.pack('<4sIII4s', b'glTF', 2, total, len(meta), b'JSON'))
        f.write(meta)
        f.write(bin_data)
    print('promoted COLOR_1 -> COLOR_0')


def _fix_tint_factors(path):
    data = open(path, 'rb').read()
    jlen = struct.unpack_from('<I', data, 12)[0]
    j = json.loads(data[20:20 + jlen])
    bin_data = data[20 + jlen:]
    changed = []
    for m in j.get('materials', []):
        if m.get('name') in TINTS:
            pbr = m.setdefault('pbrMetallicRoughness', {})
            pbr['baseColorFactor'] = [*lin(TINTS[m['name']]), 1.0]
            changed.append(m['name'])
    if not changed:
        return
    meta = json.dumps(j, separators=(',', ':')).encode()
    meta += b' ' * (-len(meta) % 4)
    total = 20 + len(meta) + len(bin_data)
    with open(path, 'wb') as f:
        f.write(struct.pack('<4sIII4s', b'glTF', 2, total, len(meta), b'JSON'))
        f.write(meta)
        f.write(bin_data)
    print('restored tint factors:', ', '.join(changed))


_fix_color_attrs(OUT)
_fix_tint_factors(OUT)
tris = 0
for o in CREATED:
    if o.type == 'MESH':
        o.data.calc_loop_triangles()
        tris += len(o.data.loop_triangles)
print(f'EXPORTED map -> {OUT} size={os.path.getsize(OUT)} tris={tris} objects={len(CREATED)}')
