# Chmess: an eyeball looking straight up and in eight directions. Makes its own scene; nothing else in the file is touched.
import bpy, math, os, sys
import numpy as np
from mathutils import Vector, Matrix, Quaternion

OUT = os.environ.get("CHMESS_EYE_OUT") or os.path.join(os.path.expanduser("~"), "Pictures", "chmess-render", "eye")
SIZE, SAMPLES, NAME = 256, 40, "Chmess Eye"
IRIS, PUPIL, TILT = math.radians(33), math.radians(14.5), math.radians(42)      # sizes seen from the centre of the ball, and how far it turns

old = bpy.data.scenes.get(NAME); sc = bpy.data.scenes.new(NAME + " new")
if old:
    for o in list(old.collection.all_objects): bpy.data.objects.remove(o, do_unlink=True)
    bpy.data.scenes.remove(old)
sc.name = NAME
ONLY = globals().get("ONLY")

# ---- painted map of the ball: x = around the gaze axis, y = angle away from it
W, H = 2048, 1024
rng = np.random.default_rng(11)
az = np.linspace(0, 2 * math.pi, W, endpoint=False)[None, :]; th = np.linspace(0, math.pi, H)[:, None]
def ring_noise(n, seed):                               # noise that closes on itself around the ball
    r = np.random.default_rng(seed); return sum(r.normal() * np.cos(k * az + r.uniform(0, 6.28)) / math.sqrt(n) for k in r.integers(n // 3, n * 2, n))
fibre = ring_noise(70, 1) * .5 + ring_noise(26, 2) * .5
edge = IRIS * (1 + .008 * ring_noise(9, 3))
back = .75 * ring_noise(5, 5) + .35 * ring_noise(15, 6)      # ragged edge where the white ends and the raw red flesh of the back begins
t = np.clip((th - PUPIL) / (edge - PUPIL), 0, 1)
iris = .26 + .17 * fibre * np.sin(math.pi * np.clip(t * 1.1, 0, 1)) + .20 * np.exp(-((t - .25) / .16) ** 2) - .22 * t ** 5
ball = np.full((H, W), .86); ball -= .16 * np.clip((th - math.radians(75)) / math.radians(60), 0, 1)
def vein(a, b, da, width, depth):                      # wanders from the back of the ball toward the iris and splits
    x, y = a, b
    while y > IRIS * 1.45 and width > .020:
        da = da * .86 + rng.normal() * .050; x += da * .09 / max(.25, math.sin(y)); y -= .007 + abs(rng.normal()) * .002
        cx, cy = int((x % (2 * math.pi)) / (2 * math.pi) * W), int(y / math.pi * H); R = 12
        for dy in range(-R, R + 1):
            q = cy + dy
            if 0 <= q < H:
                s = math.sin(q / H * math.pi); wx = int(R / max(.15, s)) ; dx = np.arange(-wx, wx + 1)
                d = np.hypot(dx * 2 * math.pi / W * s, dy * math.pi / H); c = (cx + dx) % W
                ball[q, c] = np.minimum(ball[q, c], 1 - (1 - .07) * np.clip(1.6 - d / width, 0, 1) * depth + (ball[q, c] - 1) * (d > width * 1.6))
        width *= .9945
        if rng.random() < .018: vein(x, y, da + rng.choice([-1, 1]) * rng.uniform(.25, .5), width * .75, depth * .95)
for k in range(9): vein(k * 2 * math.pi / 9 + rng.normal() * .12, math.radians(128), rng.normal() * .2, rng.uniform(.030, .048), rng.uniform(.85, 1))
v = np.where(th < PUPIL, .004, iris); limbus = np.clip((th - edge) / .05 + .5, 0, 1); limbus = limbus * limbus * (3 - 2 * limbus)
v = v * (1 - limbus) + ball * limbus; v = v * (1 - .62 * np.exp(-((th - edge) / .045) ** 2)); v = np.clip(v, .003, .95)
flesh = np.clip((th - math.radians(85) - .085 * back) / .10, 0, 1); flesh = flesh * flesh * (3 - 2 * flesh)
v = v * (1 - flesh) + np.clip(.050 + .040 * back * np.sin(th * 3), .012, .12) * flesh          # deep red: almost black once the colour is gone
# the same surface flattened around the pupil, for the game: distance from the middle = angle from the gaze, edge = 140 degrees
M = 512; yy, xx = (np.mgrid[0:M, 0:M] + .5) / M * 2 - 1; rr = np.hypot(xx, yy); a_ = np.arctan2(-yy, xx) % (2 * math.pi)
FLAT = np.sqrt(v[np.clip((rr * math.radians(140) / math.pi * H).astype(int), 0, H - 1), np.clip((a_ / (2 * math.pi) * W).astype(int), 0, W - 1)])
img = bpy.data.images.new("chmess eye map", W, H, float_buffer=True); img.colorspace_settings.name = "Non-Color"
px = np.ones((H, W, 4), np.float32); px[..., :3] = v[..., None]; img.pixels.foreach_set(px.ravel()); img.pack()

def sphere(name, r, bulge=0., nu=192, nv=128):
    vs, fs, uv = [], [], []
    for j in range(nv + 1):
        a = math.pi * j / nv; rr = r + bulge * max(0, 1 - (a / (IRIS * 1.12)) ** 2) ** 1.5
        for i in range(nu + 1): p = 2 * math.pi * i / nu; vs.append((rr * math.sin(a) * math.cos(p), rr * math.sin(a) * math.sin(p), rr * math.cos(a))); uv.append((i / nu, j / nv))
    for j in range(nv):
        for i in range(nu): k = j * (nu + 1) + i; fs.append((k, k + nu + 1, k + nu + 2, k + 1))
    me = bpy.data.meshes.new(name); me.from_pydata(vs, [], fs); lay = me.uv_layers.new()
    for l in me.loops: lay.data[l.index].uv = uv[l.vertex_index]
    for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o
def mat(name):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; n.clear()
    out, b = n.new("ShaderNodeOutputMaterial"), n.new("ShaderNodeBsdfPrincipled"); m.node_tree.links.new(b.outputs[0], out.inputs[0]); return m, n, m.node_tree.links, b
eye = sphere("eyeball", 1); m, n, l, b = mat("chmess eyeball")
tx = n.new("ShaderNodeTexImage"); tx.image = img; tx.extension = "EXTEND"; l.new(tx.outputs[0], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = .35; b.inputs["Specular IOR Level"].default_value = .25
eye.data.materials.append(m)
wet = sphere("wet film", 1.004, .085); wet.parent = eye; wet.visible_shadow = False; m, n, l, b = mat("chmess wet film"); n.clear()      # only adds the shine
o_, mix, tr, gl, fr = (n.new(k) for k in ("ShaderNodeOutputMaterial", "ShaderNodeMixShader", "ShaderNodeBsdfTransparent", "ShaderNodeBsdfGlossy", "ShaderNodeFresnel"))
fr.inputs[0].default_value = 1.38; gl.inputs["Roughness"].default_value = .06
l.new(fr.outputs[0], mix.inputs[0]); l.new(tr.outputs[0], mix.inputs[1]); l.new(gl.outputs[0], mix.inputs[2]); l.new(mix.outputs[0], o_.inputs[0]); wet.data.materials.append(m)

cam = bpy.data.cameras.new("top"); cam.type = "ORTHO"; cam.ortho_scale = 2.02; co = bpy.data.objects.new("top", cam); co.location = (0, 0, 6); sc.collection.objects.link(co); sc.camera = co
def area(name, loc, size, power):
    a = bpy.data.lights.new(name, "AREA"); a.shape = "RECTANGLE"; a.size, a.size_y = size; a.energy = power
    o = bpy.data.objects.new(name, a); o.location = loc; o.rotation_euler = (-Vector(loc)).to_track_quat("-Z", "Y").to_euler(); sc.collection.objects.link(o)
area("key", (1.45, 1.45, 4.8), (1.3, 1.0), 150)          # upper right, like the board
wd = bpy.data.worlds.get("chmess eye world") or bpy.data.worlds.new("chmess eye world"); wd.use_nodes = True; sc.world = wd
bg = next(q for q in wd.node_tree.nodes if q.type == "BACKGROUND"); bg.inputs[0].default_value = (1, 1, 1, 1); bg.inputs[1].default_value = .16
r = sc.render; r.engine = "CYCLES"; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = False; r.resolution_x = r.resolution_y = SIZE; r.film_transparent = True; sc.cycles.max_bounces = 3
r.image_settings.file_format = "PNG"; r.image_settings.color_mode = "RGBA"; sc.view_settings.view_transform = "Standard"
os.makedirs(OUT, exist_ok=True)
flat = bpy.data.images.new("chmess eye flat", M, M); flat.colorspace_settings.name = "Non-Color"; q = np.ones((M, M, 4), np.float32); q[..., :3] = FLAT[::-1, :, None]; flat.pixels.foreach_set(q.ravel()); flat.filepath_raw = os.path.join(OUT, "eye-map.png"); flat.file_format = "PNG"; flat.save()
# 0 = straight at you, 1..8 = down, down-left, left ... clockwise (the order the game uses)
for turn in range(2):                                  # two rolls of the same ball, so that neighbours do not share veins
    for i in range(9):
        if ONLY and (turn, i) not in ONLY: continue
        ang = math.radians(-90 - 45 * (i - 1)); d = Vector((math.cos(ang), math.sin(ang), 0))
        q = Quaternion(Vector((0, 0, 1)).cross(d), TILT if i else 0.) @ Quaternion((0, 0, 1), 2.1 * turn)
        eye.rotation_mode = "QUATERNION"; eye.rotation_quaternion = q
        r.filepath = os.path.join(OUT, f"eye-{turn}-{i}.png"); bpy.ops.render.render(write_still=True, scene=sc.name)
print("CHMESS eye ready", OUT)
