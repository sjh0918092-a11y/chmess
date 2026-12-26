# Chmess: sperm + egg dividing from one cell to four. Makes its own scene; nothing else in the file is touched.
import bpy, bmesh, math, random, os
import numpy as np
from mathutils import Vector, noise

OUT = os.path.join(os.path.expanduser("~"), "Pictures", "chmess-render", "division")
SIZE, SAMPLES = 1024, 96
NAME = "Chmess Cells"

def fresh_scene():
    old = bpy.data.scenes.get(NAME)
    sc = bpy.data.scenes.new(NAME + " new")
    if old:
        for o in list(old.collection.all_objects): bpy.data.objects.remove(o, do_unlink=True)
        for c in list(old.collection.children): bpy.data.collections.remove(c)
        bpy.data.scenes.remove(old)
    sc.name = NAME
    return sc

def material(name, base, rough, bump, scale, sss):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    n.clear()
    out, b = n.new("ShaderNodeOutputMaterial"), n.new("ShaderNodeBsdfPrincipled")
    b.inputs["Base Color"].default_value = (base, base, base, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Subsurface Weight"].default_value = sss
    b.inputs["Subsurface Scale"].default_value = .05
    t, k = n.new("ShaderNodeTexNoise"), n.new("ShaderNodeBump")
    t.inputs["Scale"].default_value, t.inputs["Detail"].default_value = scale, 6
    k.inputs["Strength"].default_value, k.inputs["Distance"].default_value = bump, .03
    l.new(t.outputs["Fac"], k.inputs["Height"]); l.new(k.outputs["Normal"], b.inputs["Normal"]); l.new(b.outputs["BSDF"], out.inputs["Surface"])
    return m

def blob(col, name, loc, radius, mat, rough=0., freq=2., squash=(1, 1, 1), rot=(0, 0, 0), detail=5, seed=0):
    """Lumpy ellipsoid"""
    me = bpy.data.meshes.new(name)
    import bmesh
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=detail, radius=1)
    off = Vector((seed * 7.3, seed * 3.1, seed * 1.7))
    for v in bm.verts:
        d = v.co.normalized()
        v.co = d * (1 + rough * noise.noise(d * freq + off) + rough * .4 * noise.noise(d * freq * 2.7 + off))
        v.co = Vector((v.co.x * squash[0], v.co.y * squash[1], v.co.z * squash[2])) * radius
    bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    me.materials.append(mat)
    o = bpy.data.objects.new(name, me); o.location, o.rotation_euler = loc, rot
    col.objects.link(o)
    return o

def collection(sc, name):
    c = bpy.data.collections.new(name); sc.collection.children.link(c); return c

def build_sperm(sc, mat):
    c = collection(sc, "sperm")
    # Swims to +x here; the whole thing is turned toward the upper right at the end.
    head = blob(c, "head", (1.02, 0, 0), 1, mat, .03, 1.4, (.52, .37, .24), detail=6, seed=2)
    for v in head.data.vertices:                      # narrower toward the neck, slight dent on top
        v.co.y *= 1 + .16 * v.co.x / .47
        v.co.z -= .06 * math.exp(-((v.co.x + .10) / .15) ** 2 - (v.co.y / .13) ** 2) * (v.co.z > 0)
    cu = bpy.data.curves.new("tail", "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = 1; cu.bevel_resolution = 6; cu.use_fill_caps = True
    s = cu.splines.new("NURBS"); n = 60; s.points.add(n - 1); s.use_endpoint_u = True; s.order_u = 4
    for i in range(n):
        f = i / (n - 1); x = .64 - 2.35 * f
        y = math.sin(f * 7.6) * (.03 + .27 * f); z = .05 * math.sin(f * 9 + 1) * f
        r = (.15 if f < .16 else .15 - .07 * min(1, (f - .16) / .75)) * (1 + (.09 * math.sin(f * 200) if f < .16 else 0))
        s.points[i].co = (x, y, z, 1); s.points[i].radius = r
    cu.materials.append(mat); t = bpy.data.objects.new("tail", cu); c.objects.link(t)
    root = bpy.data.objects.new("sperm turn", None); c.objects.link(root); root.rotation_euler = (0, 0, math.radians(40)); root.location = (.02, .12, 0)
    for o in (head, t): o.parent = root
    return c

def build_corona(sc, mat):
    """Small cells clinging around the egg. Same in all three pictures."""
    c = collection(sc, "corona"); rnd = random.Random(11); placed = []
    for ring, (rad, count, size) in enumerate(((1.30, 30, .125), (1.50, 34, .135), (1.40, 30, .125))):
        for i in range(count):
            a = 2 * math.pi * (i + rnd.uniform(-.38, .38)) / count; r = rad + rnd.uniform(-.04, .05); z = rnd.uniform(-.25, .25) + (.12 if ring == 2 else 0)
            q = size * rnd.uniform(.72, 1.25); k = len(placed); placed.append(1)
            blob(c, f"cell {k}", (r * math.cos(a), r * math.sin(a), z), q, mat, .12, 1.3, (1.22, rnd.uniform(.80, 1.0), .95), (rnd.uniform(-.5, .5), rnd.uniform(-.5, .5), a + rnd.uniform(-.5, .5)), 3, k + 5)
    return c

def ellipsoid(p, c, r):
    q = p - c; k0 = np.linalg.norm(q / r, axis=1); k1 = np.linalg.norm(q / r ** 2, axis=1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-6)

def dividing_cell(col, name, mat, mother, a, b, t, seed):
    """One cell pinching into two. mother, a, b = (center, radii). t: 0 = whole, 1 = apart (drawn as two separate cells)."""
    mother, a, b = ([np.array(v, float) for v in m] for m in (mother, a, b))
    parts = [(a, b)] if t < 1 else [(a, None), (b, None)]
    for n, (p, q) in enumerate(parts):
        me = bpy.data.meshes.new(name); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=6, radius=1); bm.to_mesh(me); bm.free()
        d = np.empty(len(me.vertices) * 3); me.vertices.foreach_get("co", d); d = d.reshape(-1, 3); d /= np.linalg.norm(d, axis=1, keepdims=True)
        if q is None: base, f = p[0], lambda x: ellipsoid(x, *p)
        else:
            e = t * t * (3 - 2 * t); base = mother[0] * (1 - e) + (a[0] + b[0]) / 2 * e
            ca, cb = (mother[0] * (1 - e) + m[0] * e for m in (a, b)); g = e ** 1.4; ra, rb = (mother[1] * (1 - g) + m[1] * g for m in (a, b)); k = .55 * (1 - t) ** 1.2 + .02
            def f(x):
                u, v = ellipsoid(x, ca, ra), ellipsoid(x, cb, rb); h = np.clip(.5 + .5 * (v - u) / k, 0, 1)
                return v * (1 - h) + u * h - k * h * (1 - h) + k * .25 * max(0, 1 - e / .6)   # two overlapping halves would swell otherwise
        # walk inward from outside until the surface is met, then refine
        r = np.full(len(d), 1.9); alive = np.ones(len(d), bool)
        for _ in range(190):
            hit = f(base + d * r[:, None]) <= 0; alive &= ~hit; r[alive] -= .01
        lo, hi = r.copy(), r + .01
        for _ in range(12):
            m = (lo + hi) / 2; inside = f(base + d * m[:, None]) <= 0; lo = np.where(inside, m, lo); hi = np.where(inside, hi, m)
        r = np.maximum(lo, .03)
        off = Vector((seed * 7.3 + n, seed * 3.1, seed * 1.7)); axis = (b[0] - a[0]) / np.linalg.norm(b[0] - a[0]); strain = 4 * t * (1 - t) if q is not None else 0
        co = base + d * r[:, None]; near = np.exp(-((co - base) @ axis / .22) ** 2) * strain
        for i, x in enumerate(d):
            v = Vector(x); w = .035 * (noise.noise(v * 1.7 + off) + .4 * noise.noise(v * 4.6 + off))
            # skin gathers into folds that run into the furrow
            if near[i] > .02: side = np.cross(axis, x); w += .035 * near[i] * math.sin(11 * math.atan2(side[2], side[1] + side[0]) + 3 * noise.noise(v * 2 + off))
            co[i] += x * w * r[i]
        me.vertices.foreach_set("co", co.ravel()); me.update()
        for p_ in me.polygons: p_.use_smooth = True
        me.materials.append(mat); col.objects.link(bpy.data.objects.new(f"{name} {n}", me))

ONE = ((0, 0, 0), (1, 1, 1))
LEFT, RIGHT = ((-.52, .04, 0), (.518, .742, .70)), ((.52, -.04, 0), (.518, .742, .70))
R4 = (.49, .47, .52)
LEFT2 = (((-.51, .46, -.03), R4), ((-.49, -.51, .04), R4)); RIGHT2 = (((.49, .51, .04), R4), ((.51, -.46, -.03), R4))
# name: (first division, left cell's division, right cell's division). The right cell lags behind the left one.
STAGES = {
    "egg-0": (0, 0, 0), "egg-1": (.38, 0, 0), "egg-2": (.62, 0, 0), "egg-3": (.84, 0, 0), "egg-4": (1, 0, 0),
    "egg-5": (1, .55, 0), "egg-6": (1, .84, .45), "egg-7": (1, 1, .80), "egg-8": (1, 1, 1),
}
def build_egg(sc, name, stage, mat):
    c = collection(sc, name); first, left, right = stage
    if first < 1: dividing_cell(c, name, mat, ONE, LEFT, RIGHT, first, 20)
    else:
        for who, m, kids, t in (("left", LEFT, LEFT2, left), ("right", RIGHT, RIGHT2, right)): dividing_cell(c, f"{name} {who}", mat, m, *kids, t, 21 if who == "left" else 22)
    return c

sc = fresh_scene()
skin = material("chmess skin", .80, .42, .22, 5., .08)
fuzz = material("chmess corona", .74, .5, .3, 7., .08)
sperm = build_sperm(sc, material("chmess sperm", .85, .38, .10, 7., .05))
corona = build_corona(sc, fuzz)
eggs = {name: build_egg(sc, name, stage, skin) for name, stage in STAGES.items()}

# straight down, no perspective
cam = bpy.data.cameras.new("top"); cam.type = "ORTHO"; cam.ortho_scale = 3.45
co = bpy.data.objects.new("top", cam); co.location = (0, 0, 10); sc.collection.objects.link(co); sc.camera = co
# one hard-ish light from the right (and a little from the top of the picture), almost no fill
sun = bpy.data.lights.new("right", "SUN"); sun.energy = 2.7; sun.angle = math.radians(9)
so = bpy.data.objects.new("right", sun); sc.collection.objects.link(so)
so.rotation_euler = Vector((-.86, -.38, -.52)).to_track_quat("-Z", "Y").to_euler()
w = bpy.data.worlds.get("chmess dark") or bpy.data.worlds.new("chmess dark"); w.use_nodes = True; sc.world = w
bgn = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND"); bgn.inputs[0].default_value = (1, 1, 1, 1); bgn.inputs[1].default_value = .05

r = sc.render
r.engine = "CYCLES"; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = False
r.resolution_x = r.resolution_y = SIZE; r.resolution_percentage = 100; r.film_transparent = True
r.image_settings.file_format = "PNG"; r.image_settings.color_mode = "RGBA"; r.image_settings.color_depth = "8"
sc.view_settings.view_transform = "Standard"
os.makedirs(OUT, exist_ok=True)

shots = {"sperm": [sperm], **{k: [v, corona] for k, v in eggs.items()}}
for name, show in shots.items():
    for c in (sperm, corona, *eggs.values()): c.hide_render = c not in show
    r.filepath = os.path.join(OUT, name + ".png")
    bpy.ops.render.render(write_still=True, scene=sc.name)
    print("CHMESS saved", r.filepath)
# leave the viewport on the plain egg
for c in (sperm, corona, *eggs.values()): c.hide_viewport = c not in (corona, eggs["egg-0"])
if bpy.context.window: bpy.context.window.scene = sc
print("CHMESS done")
