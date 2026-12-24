import bpy, sys, mathutils

argv = sys.argv[sys.argv.index('--') + 1:]
blend_path, out_path = argv[0], argv[1]
budget = int(argv[2]) if len(argv) > 2 else 240000

bpy.ops.wm.open_mainfile(filepath=blend_path)
sc = bpy.context.scene
sc.frame_set(1)
dg = bpy.context.evaluated_depsgraph_get()

def world_tris(o):
    ev = o.evaluated_get(dg)
    m = ev.to_mesh()
    n = len(m.loop_triangles) if hasattr(m, 'loop_triangles') else 0
    m.calc_loop_triangles()
    n = len(m.loop_triangles)
    ev.to_mesh_clear()
    return n

def bbox_world(o):
    pts = [o.matrix_world @ mathutils.Vector(c) for c in o.bound_box]
    mn = [min(p[i] for p in pts) for i in range(3)]
    mx = [max(p[i] for p in pts) for i in range(3)]
    return mn, mx

# 1) delete studio floor / oversized backdrop objects
for o in list(sc.objects):
    if o.type != 'MESH':
        continue
    mn, mx = bbox_world(o)
    if (mx[0] - mn[0]) > 10 or (mx[1] - mn[1]) > 10:
        nm = o.name
        bpy.data.objects.remove(o, do_unlink=True)
        print('removed backdrop:', nm)

# 2) clamp subsurf to level 1 (matches the studio export), then apply modifiers
for o in sc.objects:
    if o.type == 'MESH':
        for m in o.modifiers:
            if m.type == 'SUBSURF':
                m.levels = 1
                m.render_levels = 1
bpy.ops.object.select_all(action='DESELECT')
applied = 0
for o in list(sc.objects):
    if o.type != 'MESH':
        continue
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    for m in list(o.modifiers):
        try:
            bpy.ops.object.modifier_apply(modifier=m.name)
            applied += 1
        except Exception as e:
            print('modifier apply failed:', o.name, m.name, e)
print('modifiers applied:', applied)

def descendants(root):
    out = []
    stack = list(root.children)
    while stack:
        c = stack.pop()
        out.append(c)
        stack.extend(c.children)
    return out

wheel_tags = ['FL', 'FR', 'RL', 'RR']
wheel_empties = {t: bpy.data.objects.get(f'Wheel_{t}') for t in wheel_tags}
wheel_parts = {}
wheel_part_set = set()
for t, e in wheel_empties.items():
    parts = [o for o in descendants(e) if o.type == 'MESH'] if e else []
    wheel_parts[t] = parts
    for p in parts:
        wheel_part_set.add(p.name)

caliper_parts = {}
for t in wheel_tags:
    lst = []
    for o in sc.objects:
        if o.type != 'MESH' or o.name in wheel_part_set:
            continue
        if 'caliper' in o.name.lower() and t in o.name:
            lst.append(o)
    caliper_parts[t] = lst

special = set(wheel_part_set)
for t in wheel_tags:
    for o in caliper_parts[t]:
        special.add(o.name)
statics = [o for o in sc.objects if o.type == 'MESH' and o.name not in special]
print('statics:', len(statics), 'wheel parts:', {t: len(v) for t, v in wheel_parts.items()},
      'calipers:', {t: len(v) for t, v in caliper_parts.items()})

# 2b) ensure every mesh has a UV layer (textured materials fail to compile otherwise)
for o in sc.objects:
    if o.type == 'MESH' and not o.data.uv_layers:
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        try:
            bpy.ops.uv.smart_project(angle_limit=1.2)
        except Exception as e:
            print('smart_project failed:', o.name, e)
            o.data.uv_layers.new(name='UVMap')
        bpy.ops.object.mode_set(mode='OBJECT')
        print('added UV layer:', o.name)

# 3) decimate to budget (wheels keep extra detail)
dg = bpy.context.evaluated_depsgraph_get()
counts = {}
total = 0
for o in sc.objects:
    if o.type == 'MESH':
        c = world_tris(o)
        counts[o.name] = c
        total += c
print('post-apply tris:', total)
ratio = budget / max(total, 1)
for o in sc.objects:
    if o.type != 'MESH':
        continue
    c = counts.get(o.name, 0)
    if c < 600:
        continue
    r = ratio * (1.7 if o.name in wheel_part_set else 1.0)
    r = min(r, 1.0)
    if r > 0.98:
        continue
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    mod = o.modifiers.new('dec', 'DECIMATE')
    mod.decimate_type = 'COLLAPSE'
    mod.ratio = r
    try:
        bpy.ops.object.modifier_apply(modifier=mod.name)
    except Exception as e:
        print('decimate failed:', o.name, e)
        o.modifiers.remove(mod)

def join_into(objs, active, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = active
    bpy.ops.object.join()
    active.name = name
    return active

# 4) join statics into one mesh (world placement preserved by join)
active = statics[0]
body = join_into(statics, active, 'BodyStatic')
mw = body.matrix_world.copy()
body.parent = None
body.matrix_world = mw

# 5) join each wheel's parts (stays under its Wheel_<tag> empty)
for t in wheel_tags:
    parts = [o for o in wheel_parts[t] if o.name in bpy.data.objects]
    if not parts:
        continue
    direct = [o for o in parts if o.parent and o.parent.name == f'Wheel_{t}']
    act = direct[0] if direct else parts[0]
    join_into(parts, act, f'WheelSpin_{t}')

# 6) calipers: join per corner, parent under a new Caliper_<tag> empty at wheel centre
for t in wheel_tags:
    parts = [o for o in caliper_parts[t] if o.name in bpy.data.objects]
    if not parts:
        continue
    cal = join_into(parts, parts[0], f'CaliperMesh_{t}')
    cal.parent = None
    emp = bpy.data.objects.new(f'Caliper_{t}', None)
    sc.collection.objects.link(emp)
    we = wheel_empties[t]
    emp.location = we.matrix_world.translation.copy()
    dg2 = bpy.context.evaluated_depsgraph_get()
    cal.parent = emp
    cal.matrix_parent_inverse = emp.matrix_world.inverted()

# 7) drop leftover empties / curves / cameras / lights
keep = {'BodyStatic'} | {f'Wheel_{t}' for t in wheel_tags} | {f'Caliper_{t}' for t in wheel_tags} \
    | {f'WheelSpin_{t}' for t in wheel_tags} | {f'CaliperMesh_{t}' for t in wheel_tags}
for o in list(sc.objects):
    if o.name not in keep:
        bpy.data.objects.remove(o, do_unlink=True)

dg = bpy.context.evaluated_depsgraph_get()
final = 0
for o in sc.objects:
    if o.type == 'MESH':
        final += world_tris(o)
print('final tris:', final, 'objects:', [o.name for o in sc.objects])

bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=out_path, export_format='GLB', use_selection=True,
                          export_apply=True, export_animations=False, export_extras=False)
print('EXPORTED', out_path)
