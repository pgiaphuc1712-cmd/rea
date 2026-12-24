import bpy
import json
import os
import sys

OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else '/tmp/rawmap.glb'

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)


def lin(hexv):
    out = []
    for shift in (16, 8, 0):
        c = ((hexv >> shift) & 255) / 255.0
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (*out, 1.0)


mat = bpy.data.materials.new('terrain_flat')
mat.use_nodes = True
bsdf = mat.node_tree.nodes['Principled BSDF']
bsdf.inputs['Base Color'].default_value = lin(0x5d8a48)
bsdf.inputs['Roughness'].default_value = 1.0

bpy.ops.mesh.primitive_plane_add(size=2600, location=(0, 0, 0))
ground = bpy.context.active_object
ground.name = 'flat_ground'
ground.data.name = 'flat_ground'
ground.data.materials.append(mat)

os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_apply=True, export_yup=True,
                          export_materials='EXPORT', export_cameras=False, export_lights=False)

colliders_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'building_colliders.json')
with open(colliders_path, 'w') as f:
    json.dump([], f)
print(f'FLAT MAP EXPORTED -> {OUT} size={os.path.getsize(OUT)}')
