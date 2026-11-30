"""Rebuild the authored terrace in Blender, then run terrace.mjs to bake the web media.

blender -b apps/blog/scripts/assets/colonnade.blend --python-exit-code 1 --python apps/blog/scripts/terrace.py
Requires gltfpack on PATH or its executable path in GLTFPACK.
"""
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

import bpy

scripts = Path(__file__).resolve().parent
assets = scripts / "assets"
sys.dont_write_bytecode = True
sys.path.insert(0, str(assets))
import architecture
import campagna
import garden
import paving

scene = bpy.context.scene
scene.frame_set(scene.frame_start)
architecture.build()
campagna.build()
garden.build()
paving.build()

# Export the camera and animated traveler as one clip. Keep named nodes so
# the authored geometry and animation tracks can be inspected in the shipped model.
media = scripts.parent / "public" / "media"
with TemporaryDirectory(dir=media) as directory:
    raw = Path(directory) / "terrace.glb"
    packed = Path(directory) / "packed.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(raw), export_format="GLB", export_cameras=True, export_lights=True,
        export_animations=True, export_animation_mode="ACTIVE_ACTIONS",
        export_nla_strips_merged_animation_name="The ascent", export_yup=True,
        export_image_format="AUTO", export_vertex_color="NONE", export_frame_range=True,
        export_anim_slide_to_zero=True,
    )
    subprocess.run([
        os.environ.get("GLTFPACK", "gltfpack"), "-i", str(raw), "-o", str(packed),
        "-cc", "-ce", "ext", "-vp", "16", "-vt", "16", "-af", "24", "-km", "-kn",
    ], check=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(assets / "colonnade.blend"), compress=True)
    packed.replace(media / "colonnade.glb")
