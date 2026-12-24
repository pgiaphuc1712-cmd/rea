import bpy
import json
import os
import sys

OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else '/tmp/rawmap.glb'
HERE = os.path.dirname(os.path.abspath(__file__))
TEX = os.path.abspath(os.path.join(HERE, '..', 'assets', 'textures', 'asphalt_plain.png'))

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)

mat = bpy.data.materials.new('terrain_asphalt')
mat.use_nodes = True
nt = mat.node_tree
bsdf = nt.nodes['Principled BSDF']
tex = nt.nodes.new('ShaderNodeTexImage')
tex.image = bpy.data.images.load(TEX)
tex.extension = 'REPEAT'
nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
bsdf.inputs['Roughness'].default_value = 0.96

bpy.ops.mesh.primitive_plane_add(size=2600, location=(0, 0, 0))
ground = bpy.context.active_object
ground.name = 'flat_ground'
ground.data.name = 'flat_ground'
for loop in ground.data.uv_layers.active.data:
    loop.uv = (loop.uv[0] * 400, loop.uv[1] * 400)
ground.data.materials.append(mat)

os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_apply=True, export_yup=True,
                          export_materials='EXPORT', export_cameras=False, export_lights=False)

colliders_path = os.path.join(HERE, 'building_colliders.json')
with open(colliders_path, 'w') as f:
    json.dump([], f)
print(f'FLAT ASPHALT MAP EXPORTED -> {OUT} size={os.path.getsize(OUT)}')
