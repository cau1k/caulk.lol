"""The west portrait brazier passes in front of the wool. Render its exact
silhouette in the actor's gate once, so it can occlude any phase of the wind.
Run against the saved portrait scene, before its camera transparency pass.
"""

import sys
from pathlib import Path

import bpy

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).parent))
from studio import scene

source = Path(sys.argv[sys.argv.index("--") + 1])
bowl = bpy.data.objects["Votive"]
assert bowl.location.x < 0 and scene.camera.data.lens == 38
metal = {o for o in bowl.children if not o.name.startswith(("Flame", "Ember"))}
for ob in scene.objects:
    if ob.type in ("MESH", "CURVE"):
        ob.visible_camera = ob in metal
scene.compositing_node_group = None
scene.render.film_transparent = True
scene.render.image_settings.color_mode = "RGBA"
scene.render.resolution_x = 660
scene.render.resolution_y = 620
scene.camera.data.lens = 46 / 0.62
scene.camera.data.shift_y = 0.15 / 0.62
scene.camera.data.dof.use_dof = False
scene.cycles.samples = 12
scene.cycles.device = "CPU"
scene.cycles.use_denoising = False
scene.render.filepath = str(source / "bowl.png")
bpy.ops.render.render(write_still=True)
