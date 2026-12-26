# Chmess: the whole screen is a machine; the paper cards lie on top of it. The ring in front drives the tab frame, the wheels behind run on the clock. Makes its own scene; nothing else in the file is touched.
# Play the timeline, or drag the "tab" value on the object TAB (0 = left tab, 1 = right tab): everything turns together.
import bpy, math
from mathutils import Vector

NAME = "Chmess Machine"
M = .06                      # tooth size. 1 unit = 100 px on a 1920x1080 screen
PITCH = math.pi * M
TRAVEL = 9 * PITCH           # the tab frame moves exactly nine teeth
RACK_TEETH = 20
RACK_LEFT = 5                 # teeth to the left of the tab frame, so both driving wheels stay in mesh all the way
# Solved so that all the gears close into a loop and two of them mesh with the rack at once.
TEETH = [16, 10, 14, 20, 9, 20, 12, 14, 18, 11, 22, 12, 18, 11, 21, 9, 24, 14, 10, 18, 13, 21, 11, 16, 10, 20, 9, 17, 12, 22, 9, 14, 19, 10, 17, 24, 12, 9, 20, 13, 23, 10, 21, 9, 15, 17]
XY = [(0.0, 0.0), (0.78, -0.0008), (1.5, 0.0), (2.52, 0.0), (3.3896, -0.0257), (4.2592, 0.0), (5.2192, 0.0008), (5.9992, 0.0), (6.9592, 0.0), (7.8292, -0.0009), (8.8192, 0.0), (9.8392, -0.0009), (10.7392, 0.0), (10.7376, -0.87), (10.7392, -1.83), (10.7376, -2.73), (10.7392, -3.72), (10.7392, -4.86), (10.7409, -5.58), (10.7392, -6.42), (10.7409, -7.35), (10.7392, -8.37), (10.7409, -9.33), (10.7392, -10.14), (9.9593, -10.1504), (9.0594, -10.14), (8.1894, -10.1516), (7.4095, -10.14), (6.5396, -10.1463), (5.5196, -10.14), (4.5897, -10.1555), (3.8999, -10.14), (2.9099, -10.14), (2.0399, -10.1298), (1.23, -10.14), (-0.0, -10.14), (-0.0, -9.06), (0.0019, -8.43), (-0.0, -7.56), (0.0017, -6.57), (-0.0, -5.49), (0.0018, -4.5), (-0.0, -3.57), (0.0018, -2.67), (-0.0, -1.95), (-0.0, -0.99)]
PHI = [0.0, 3.45318, 0.90128, 2.66778, -2.53305, 4.48144, -4.06332, 6.84682, -2.00918, 6.71227, -0.07041, 3.52999, 0.96446, -2.29716, 2.10347, -6.65947, 3.61221, -7.08996, 9.61734, -4.47338, 5.83559, -2.86709, 4.33612, -2.29728, -1.0019, 8.49459, -25.4663, 21.59067, -34.75806, 27.08897, -73.49034, 55.73398, -32.30375, 73.90946, -45.11932, 40.5989, -73.08202, 104.59163, -41.4868, 71.19204, -34.49963, 87.98266, -36.28372, 93.38188, -50.16076, 50.54268]
CONTACT, RACK_PHASE = 3, 84.771500

def fresh_scene():
    old = bpy.data.scenes.get(NAME); sc = bpy.data.scenes.new(NAME + " new")
    if old:
        for o in list(old.collection.all_objects): bpy.data.objects.remove(o, do_unlink=True)
        for c in list(old.collection.children): bpy.data.collections.remove(c)
        bpy.data.scenes.remove(old)
    sc.name = NAME; return sc

def material(name, base, rough):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name); m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links; n.clear()
    out, b = n.new("ShaderNodeOutputMaterial"), n.new("ShaderNodeBsdfPrincipled")
    b.inputs["Roughness"].default_value = rough
    t, r, k = n.new("ShaderNodeTexNoise"), n.new("ShaderNodeValToRGB"), n.new("ShaderNodeBump")      # blotchy old iron
    t.inputs["Scale"].default_value, t.inputs["Detail"].default_value = 3.2, 9
    r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = .32, .68
    r.color_ramp.elements[0].color, r.color_ramp.elements[1].color = (base * .45,) * 3 + (1,), (base,) * 3 + (1,)
    k.inputs["Strength"].default_value, k.inputs["Distance"].default_value = .35, .02
    l.new(t.outputs["Fac"], r.inputs["Fac"]); l.new(r.outputs["Color"], b.inputs["Base Color"])
    l.new(t.outputs["Fac"], k.inputs["Height"]); l.new(k.outputs["Normal"], b.inputs["Normal"]); l.new(b.outputs["BSDF"], out.inputs["Surface"])
    return m

FLANK = ((-1.2, .72), (-.55, .60), (0, .47), (.55, .335), (.95, .21))
def gear_ring(z):
    r, a = M * z / 2, math.pi / z
    return [((r + h * M) * math.cos(t), (r + h * M) * math.sin(t)) for i in range(z) for s, prof in ((-1, FLANK), (1, FLANK[::-1])) for h, w in prof for t in (2 * a * i + s * a * w,)]
def rack_ring(x0, n, y, back):
    top = [(x0 + i * PITCH + s * PITCH / 2 * w, y + h * M) for i in range(n) for s, prof in ((-1, FLANK), (1, FLANK[::-1])) for h, w in prof]
    return top + [(top[-1][0] + .05, back), (top[0][0] - .05, back)]
def circle(r, n=40, c=(0, 0)): return [(c[0] + r * math.cos(2 * math.pi * i / n), c[1] + r * math.sin(2 * math.pi * i / n)) for i in range(n)]
def window(r0, r1, a0, a1, n=10):
    """opening between two spokes"""
    return [(r1 * math.cos(a0 + (a1 - a0) * i / n), r1 * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)] + \
           [(r0 * math.cos(a1 - (a1 - a0) * i / n), r0 * math.sin(a1 - (a1 - a0) * i / n)) for i in range(n + 1)]
def rect(x0, y0, x1, y1): return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]

def plate(col, name, rings, thick, bevel, mat, z=0., parent=None):
    """flat part: first ring is the outline, the others are holes"""
    cu = bpy.data.curves.new(name, "CURVE"); cu.dimensions = "2D"; cu.fill_mode = "BOTH"; cu.extrude = thick / 2; cu.bevel_depth = bevel; cu.bevel_resolution = 2; cu.offset = -bevel
    for ring in rings:
        s = cu.splines.new("POLY"); s.points.add(len(ring) - 1); s.use_cyclic_u = True
        for p, q in zip(s.points, ring): p.co = (*q, 0, 1)
    cu.materials.append(mat); o = bpy.data.objects.new(name, cu); o.location.z = z; o.parent = parent; col.objects.link(o); return o

def drive(o, path, index, text, tab, prop="tab"):
    d = o.driver_add(path, index).driver
    v = d.variables.new(); v.name = "tab"; v.targets[0].id = tab; v.targets[0].data_path = f'["{prop}"]'; d.expression = text

sc = fresh_scene()
gears = bpy.data.collections.new("gears"); slider = bpy.data.collections.new("tab frame"); words = bpy.data.collections.new("words (preview)")
for c in (gears, slider, words): sc.collection.children.link(c)
tab = bpy.data.objects.new("TAB", None); tab.empty_display_size = .3; tab.location = (5.4, -5, 0); sc.collection.objects.link(tab)
tab["tab"] = 0.; tab.id_properties_ui("tab").update(min=-.1, max=1.1, description="0 = left tab, 1 = right tab")
iron, dark, frame_mat = material("chmess iron", .62, .5), material("chmess hub", .40, .45), material("chmess frame", .74, .45)

for i, (z, (x, y), phi) in enumerate(zip(TEETH, XY, PHI)):
    r = M * z / 2; root = r - 1.2 * M; rings = [gear_ring(z)]; bore = max(.05, r * .13)
    if z >= 17:                                                       # spokes
        k = 5 if z < 22 else 6; a, b = max(.17, r * .36), root - .085
        rings += [window(a, b, 2 * math.pi * j / k + .16 * .6 / r, 2 * math.pi * (j + 1) / k - .16 * .6 / r) for j in range(k)]
    elif z >= 12:                                                     # drilled
        k = 5; rings += [circle(r * .155, 24, (r * .52 * math.cos(2 * math.pi * j / k), r * .52 * math.sin(2 * math.pi * j / k))) for j in range(k)]
    rings.append(circle(bore, 28))
    g = plate(gears, f"gear {i:02d} ({z})", rings, .12, .012, iron); g.location = (x, y, 0)
    plate(gears, f"hub {i:02d}", [circle(max(.105, r * .26)), circle(bore, 28)], .20, .014, dark, .02, g)
    turn = (1 if i % 2 == CONTACT % 2 else -1) * TRAVEL / r
    drive(g, "rotation_euler", 2, f"{phi:.5f}+{turn:.5f}*tab", tab)

# the rack under the top gears, with the frame hanging from it
bx, by = XY[CONTACT]; yp = by - M * TEETH[CONTACT] / 2
x0 = bx + RACK_PHASE * M / 2 + PITCH / 2; x0 += math.ceil((1.6 - x0) / PITCH) * PITCH
back = yp - .20; fx0, fx1, fy1, fy0 = x0 - .06, x0 + 1.66, back + .02, back - .58
rack_mat = material("chmess rack", .80, .4)          # same worn iron as the gears, one step brighter and finer grained
for n in rack_mat.node_tree.nodes:
    if n.type == "TEX_NOISE": n.inputs["Scale"].default_value = 11
xl = x0 - RACK_LEFT * PITCH
rack = plate(slider, "rack", [rack_ring(xl, RACK_TEETH, yp, back)], .12, .012, rack_mat)
w = .085
holder = plate(slider, "frame", [rect(fx0, fy0, fx1, fy1), rect(fx0 + w, fy0 + w, fx1 - w, fy1 - w)], .15, .026, rack_mat, .015, rack)
for bxx in (fx0 + w / 2, fx1 - w / 2):
    for byy in (fy0 + w / 2, fy1 - w / 2): plate(slider, "rivet", [circle(.030, 20)], .04, .012, dark, .10, rack).location = (bxx, byy, .10)
drive(rack, "location", 0, f"{TRAVEL:.5f}*tab", tab)

for i, text in enumerate(("\uc5f0\uad6c", "\uc5f0\uc2b5 \ub300\uad6d")):
    t = bpy.data.curves.new("word", "FONT"); t.body = text; t.size = .27; t.align_x = "CENTER"; t.align_y = "CENTER"
    o = bpy.data.objects.new(f"word {i}", t); o.location = ((fx0 + fx1) / 2 + i * TRAVEL, (fy0 + fy1) / 2 - .01, -.05); words.objects.link(o)
words.hide_render = True

# a small wind-up, the turn, a small overshoot, then back
sc.render.fps = 30; sc.frame_start, sc.frame_end = 1, 130
for f, v in ((1, 0), (18, 0), (23, -.03), (50, 1.018), (55, 1), (80, 1), (85, 1.03), (112, -.018), (117, 0), (130, 0)):
    tab["tab"] = float(v); tab.keyframe_insert('["tab"]', frame=f)
sc.frame_set(1)

# ---- the machine behind the ring: (teeth, x, y, start angle, turn per tick)
MIDDLE = [(38,-2.8100,-7.6900,0.00000,0.109956), (20,13.0200,-7.7200,0.00000,-0.261799), (44,14.5533,-8.8756,4.98680,0.119000), (44,-1.0864,-9.4452,0.73276,-0.094962), (44,12.6789,-5.8305,5.61477,0.119000), (44,1.5473,-9.6282,2.19870,0.094962), (36,0.0046,-7.3075,4.60074,0.116064), (36,10.3696,-5.1769,2.56016,-0.145444), (36,8.9102,-3.5845,5.11944,0.145444), (36,11.4152,-8.2170,2.12525,0.145444), (32,0.3826,-5.3028,0.80951,-0.130572), (32,9.7823,-9.4399,2.41115,-0.163625), (32,10.7723,-2.7513,4.46128,-0.163625), (32,8.0152,-10.1906,1.43575,0.163625), (28,15.0851,-6.7820,4.87575,-0.187000), (28,0.6689,-3.5258,5.12788,0.149226), (28,9.6640,-6.9625,3.36549,0.187000), (28,-3.5096,-5.8377,1.30009,-0.149226), (24,11.2637,-10.2322,0.74420,0.218166), (24,-3.8526,-9.2303,1.08089,-0.174097), (24,1.1499,-2.0418,6.03559,-0.174097), (24,6.5631,-9.3458,0.91405,-0.218166), (24,12.7034,-10.2642,2.22204,-0.218166), (24,-1.3835,-6.1615,2.23813,-0.174097), (24,3.4068,-10.4670,3.01507,-0.174097), (24,4.8423,-10.3530,0.15415,0.174097), (24,-3.1915,-10.5096,6.02531,0.174097), (24,1.6874,-6.6687,3.29981,-0.174097), (24,2.1406,-0.9967,4.88252,0.174097), (24,9.1145,-1.7961,5.25741,-0.218166), (20,-0.0895,-1.5876,1.88055,0.208916), (20,2.1880,0.3224,0.50226,-0.208916), (20,0.6224,-0.6215,2.97549,-0.208916), (20,10.2176,-1.0712,4.23785,0.261799), (20,8.1584,-0.8860,1.91353,0.261799), (20,8.8799,0.0728,2.92240,-0.261799), (20,7.3556,0.0059,5.67826,-0.261799), (20,3.3843,0.4159,2.63809,0.208916), (20,0.1267,0.4713,4.00217,0.208916), (20,6.2683,-0.5018,4.46306,0.261799), (20,4.3372,-0.3136,5.32293,-0.208916), (17,14.2048,-10.6721,6.27128,-0.307999), (17,10.8964,-0.1929,6.24109,-0.307999), (17,3.8189,-9.3081,1.66461,0.245783), (17,-4.4018,-7.2556,5.97574,-0.245783), (17,5.4971,0.2966,2.79657,-0.307999), (14,-0.4368,-2.9216,0.58592,-0.298451), (14,9.8246,0.4575,5.96467,0.373999), (14,3.2801,-0.9625,0.91175,-0.298451), (14,6.4334,-10.4784,1.26521,0.373999), (14,-4.0718,-4.7101,0.13370,0.298451), (14,-4.1394,-3.8728,6.08626,-0.298451), (14,-4.3144,-3.0513,0.39222,0.298451), (14,-0.8467,0.1667,5.56603,-0.298451), (14,11.7768,0.1066,2.34782,0.373999), (14,5.0557,-1.0375,2.37238,0.298451), (12,-4.0937,-2.3031,5.20411,-0.348193), (12,-3.9122,-1.6064,0.30742,0.348193), (14,14.8635,-5.5417,4.69156,0.373999), (12,11.1644,-1.2297,5.84632,-0.436332), (12,12.5509,0.2028,0.40865,-0.436332), (10,13.1911,0.0424,3.05363,0.523599), (14,15.0841,-4.7312,0.83570,-0.373999), (10,-1.5605,0.2607,2.26031,0.417832), (10,13.7905,0.0701,6.14928,-0.523599), (10,14.3852,0.1490,3.22528,0.523599), (10,-2.1394,0.4186,0.03476,-0.417832), (9,11.0636,-6.9136,3.46311,-0.581776), (12,14.9159,-3.9695,5.77931,0.436332), (12,-2.7922,0.3213,2.59854,0.348193), (12,14.8759,-3.2506,0.35320,-0.436332), (12,-4.3019,-1.0010,0.57476,-0.348193), (10,14.8843,-2.5907,5.83132,0.523599), (10,14.9687,0.2890,0.07310,-0.523599), (10,-3.4282,0.1451,0.93206,-0.417832), (9,-4.0394,-0.4283,4.68834,0.464258), (12,14.9460,-1.9336,0.72851,-0.436332), (9,-0.4093,-3.7894,0.74024,-0.464258), (9,13.7785,-7.2939,4.44165,0.581776), (9,14.6815,-1.3618,0.21397,0.581776), (9,9.2206,-7.9801,3.72285,-0.581776), (12,14.6467,-0.7327,5.56501,-0.436332), (10,-4.3110,-8.3192,0.87568,0.417832), (9,1.5782,-8.0385,1.17887,-0.464258), (9,5.2917,-9.4709,0.13011,-0.464258), (9,1.5768,-5.0083,1.01577,0.464258), (10,-4.2304,0.1087,2.24180,-0.417832), (10,-4.3251,-10.1343,2.05130,0.417832), (10,12.6778,-8.7739,3.31870,-0.523599), (9,1.4805,-4.2830,3.30016,-0.464258), (9,0.0177,-10.5894,0.06503,0.464258), (9,-0.2406,-0.5115,5.89474,0.464258), (44,4.2799,-2.5950,1.63478,-0.094962), (44,7.2889,-5.3540,6.10099,-0.119000), (44,13.0203,-2.3705,0.11542,0.119000), (44,3.8120,-5.1932,4.22063,0.094962), (36,4.1563,-7.5684,2.40447,-0.116064), (36,-2.6444,-3.7515,0.79987,0.116064), (36,-2.4874,-1.3978,3.14569,-0.116064), (32,7.4940,-7.9472,4.07905,0.163625), (32,6.9918,-2.8907,3.22254,-0.163625), (20,6.0656,-6.8338,2.43136,0.261799), (17,5.6367,-8.5366,1.22847,0.307999), (20,2.4836,-3.2731,4.31288,0.208916), (14,-1.1146,-2.4254,1.06757,0.298451), (14,11.6366,-3.8272,4.14390,0.373999), (14,12.1223,-0.8802,5.02551,-0.373999), (14,2.6817,-7.8435,2.32984,0.298451), (12,-0.7947,-4.2877,3.13625,0.348193), (12,5.4686,-4.9137,0.75074,-0.348193), (12,13.8367,-4.6132,4.92383,-0.436332), (12,5.7899,-4.2693,4.34548,0.348193), (10,14.0849,-3.5916,0.22259,-0.523599), (12,6.6406,-1.3866,2.78675,-0.436332), (10,-2.1789,-5.0507,4.35805,-0.417832), (10,2.0505,-4.2805,6.14890,0.417832), (10,12.8467,-3.9812,2.05401,-0.523599), (10,2.5695,-1.9221,2.32385,-0.417832), (10,5.4713,-6.1580,4.84091,-0.523599), (10,8.6321,-8.4879,1.73496,-0.523599), (9,-0.7794,-1.0576,0.34267,-0.464258), (9,1.8892,-5.4488,6.15242,-0.464258), (9,14.0244,-0.8310,3.06828,0.581776), (9,5.8984,-3.4539,1.52990,0.581776), (10,3.1603,-8.8366,0.51909,-0.417832), (9,2.8527,-6.4613,6.09514,-0.464258), (12,5.7361,-1.7572,5.60534,0.348193), (9,8.6812,-6.4465,3.24993,-0.581776), (9,7.7309,-1.6438,5.78625,-0.581776), (9,-1.0070,-3.3101,5.15499,0.464258), (9,-1.1168,-4.8292,2.07099,-0.464258), (9,-2.8707,-9.3570,3.62862,0.464258), (10,1.2888,0.2838,5.09345,0.417832)]
BACK = [(46,-2.8100,-7.6900,0.00000,0.109956), (46,14.5533,-8.8756,0.00000,0.119000), (34,9.7823,-9.4399,0.00000,-0.163625), (40,1.1499,-2.0418,0.00000,-0.174097), (46,6.2683,-0.5018,0.00000,0.261799), (60,11.3251,-2.0888,1.08591,-0.200713), (60,2.1420,-9.5789,0.97936,-0.084299), (30,8.8874,-5.8714,0.71848,0.401426), (30,6.4685,-10.8162,0.24256,0.168599), (24,0.7450,-5.2160,2.67230,0.290161), (24,2.6542,0.7826,5.89448,0.290161), (20,11.7893,-7.0727,5.16131,-0.273699), (20,-0.1189,0.6767,2.72380,0.348193), (20,13.9043,-5.6400,2.53823,-0.273699), (16,-3.6237,-10.6813,1.32696,-0.316123), (16,14.4886,0.0164,1.66210,0.752673), (12,14.8990,-4.3868,1.04921,0.456166), (12,14.8991,-1.6570,4.45478,1.003564), (12,-4.2016,-5.1457,0.32463,-0.421497), (12,12.3420,-10.7518,2.61530,-0.456166), (12,-1.6072,0.0892,1.43708,-0.580322), (12,-2.8071,0.0957,1.43187,0.580322), (12,-3.9438,-3.9737,5.26376,0.421497), (12,-3.9979,-0.0533,1.69691,-0.580322), (12,-4.1586,-1.2425,4.05569,0.580322), (12,-4.1722,-2.7956,1.14057,-0.421497), (12,15.0499,-3.1963,4.72001,-0.456166), (44,4.9598,-4.8073,5.82252,-0.273699), (24,6.5054,-7.8357,0.74172,0.501782), (20,-1.7273,-2.8913,0.70422,0.348193), (12,-1.9144,-4.4803,1.39357,-0.580322), (12,-2.9670,-1.3837,4.87133,-0.580322), (12,8.0116,-3.4962,6.14334,1.003564), (12,-1.2936,-10.6544,6.08649,0.421497)]
tab["clock"] = 0.; tab.id_properties_ui("clock").update(description="ticks of the escapement")
machine = bpy.data.collections.new("machine"); sc.collection.children.link(machine)
mid, deep, wall, steel = material("chmess middle", .30, .55), material("chmess back", .12, .6), material("chmess wall", .03, .8), material("chmess steel", .85, .35)

def wheel(name, z, x, y, phi, w, height, mat, scale=1., thick=.12):
    r = M * z / 2; root = r - 1.2 * M; rings = [gear_ring(z)]; bore = max(.05, min(.12, r * .13))
    if z >= 17:
        k = 5 if z < 24 else 6 if z < 40 else 8; a, b = max(.17, r * .30), root - (.085 if z < 30 else .14)
        rings += [window(a, b, 2 * math.pi * j / k + .16 * .6 / r, 2 * math.pi * (j + 1) / k - .16 * .6 / r) for j in range(k)]
    elif z >= 12: rings += [circle(r * .155, 24, (r * .52 * math.cos(2 * math.pi * j / 5), r * .52 * math.sin(2 * math.pi * j / 5))) for j in range(5)]
    rings.append(circle(bore, 28))
    g = plate(machine, name, rings, thick, .012, mat); g.location = (x, y, height); g.scale = (scale, scale, 1)
    plate(machine, name + " hub", [circle(max(.105, r * .2)), circle(bore, 28)], thick + .08, .014, mat, .02, g)
    drive(g, "rotation_euler", 2, f"{phi:.5f}+{w:.6f}*tab", tab, "clock"); return g
for i, (z, x, y, phi, w) in enumerate(MIDDLE): wheel(f"middle {i:02d}", z, x, y, phi, w, -.34, mid)
for i, (z, x, y, phi, w) in enumerate(BACK): wheel(f"back {i:02d}", z, x, y, phi, w, -.78, deep, .1 / M)
back_wall = plate(machine, "wall", [rect(-5, -11, 15.8, 1)], .1, .0, wall); back_wall.location.z = -1.15

# crank, rod and piston on the first middle wheel
z, x, y, phi, w = MIDDLE[0]; R, L = .56, 1.38; a = f"({w:.6f}*tab+.6)"
def bar(n, L, w0, w1): return [(-w0 * math.sin(t), 0 + w0 * math.cos(t)) for t in [math.pi * i / n for i in range(n + 1)]] + [(L + w1 * math.sin(t), -w1 * math.cos(t)) for t in [math.pi * i / n for i in range(n + 1)]]
rod = plate(machine, "rod", [bar(12, L, .15, .12), circle(.06, 20), circle(.05, 20, (L, 0))], .08, .012, steel); rod.location.z = -.12
drive(rod, "location", 0, f"{x:.4f}+{R}*cos{a}", tab, "clock"); drive(rod, "location", 1, f"{y:.4f}+{R}*sin{a}", tab, "clock"); drive(rod, "rotation_euler", 2, f"-asin({R}*sin{a}/{L})", tab, "clock")
piston = plate(machine, "piston", [rect(-.26, -.27, .34, .27), circle(.05, 20)], .16, .02, frame_mat); piston.location = (0, y, -.14)
drive(piston, "location", 0, f"{x:.4f}+{R}*cos{a}+sqrt({L*L:.4f}-({R}*sin{a})**2)", tab, "clock")
for s in (-1, 1):
    g = plate(machine, "guide", [rect(x + .62, y + s * .36 - .06, x + 2.2, y + s * .36 + .06)], .22, .014, mid); g.location.z = -.12

# escape wheel and the anchor that lets it go one tooth at a time
z, x, y, phi, w = MIDDLE[1]; K = 24; ro, ri = .66, .50
teeth = [(rr * math.cos(t), rr * math.sin(t)) for i in range(K) for rr, o in ((ri, 0), (ri, .45), (ro, .95), (ro, 1.0)) for t in (2 * math.pi * (i + o) / K,)]
k = 5; esc = plate(machine, "escape wheel", [teeth] + [window(.17, .40, 2 * math.pi * j / k + .12, 2 * math.pi * (j + 1) / k - .12) for j in range(k)] + [circle(.05, 24)], .08, .008, steel); esc.location = (x, y, -.10)
drive(esc, "rotation_euler", 2, f"{w:.6f}*tab", tab, "clock")
arc = lambda r, a0, a1, n=16: [(r * math.sin(a0 + (a1 - a0) * i / n), -r * math.cos(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]
d = 1.0; body = [(.12, .14), (-.12, .14), (-.2, -.02), (-.66, -.36), (-.70, -.72), (-.56, -.68), (-.50, -.42), (0, -.16), (.50, -.42), (.56, -.68), (.70, -.72), (.66, -.36), (.2, -.02)]
anchor = plate(machine, "anchor", [body, circle(.05, 20)], .09, .012, frame_mat); anchor.location = (x, y + d, -.06)
drive(anchor, "rotation_euler", 2, ".10*cos(pi*tab)", tab, "clock")

# timeline: nine ticks; the tab goes over and comes back
sc.frame_end = 216; tab.animation_data.action = None if tab.animation_data else None
for f, v in ((1, 0), (60, 0), (65, -.03), (92, 1.018), (97, 1), (150, 1), (155, 1.03), (182, -.018), (187, 0), (216, 0)):
    tab["tab"] = float(v); tab.keyframe_insert('["tab"]', frame=f)
for n in range(9):
    for f, v in ((12 + 24 * n, n), (16 + 24 * n, n + 1.13), (19 + 24 * n, n + 1)): tab["clock"] = float(v); tab.keyframe_insert('["clock"]', frame=f)
sc.frame_set(1)

cx, cy = 5.37, -5.07          # the ring runs a little past the top and bottom of the screen
cam = bpy.data.cameras.new("top"); cam.type = "ORTHO"; cam.ortho_scale = 19.2
co = bpy.data.objects.new("top", cam); co.location = (cx, cy, 10); sc.collection.objects.link(co); sc.camera = co
sun = bpy.data.lights.new("right", "SUN"); sun.energy = 3.0; sun.angle = math.radians(6)
so = bpy.data.objects.new("right", sun); sc.collection.objects.link(so); so.rotation_euler = Vector((-.80, -.36, -.62)).to_track_quat("-Z", "Y").to_euler()
wd = bpy.data.worlds.get("chmess dark") or bpy.data.worlds.new("chmess dark"); wd.use_nodes = True; sc.world = wd
bgn = next(n for n in wd.node_tree.nodes if n.type == "BACKGROUND"); bgn.inputs[0].default_value = (1, 1, 1, 1); bgn.inputs[1].default_value = .05
r = sc.render; r.resolution_x, r.resolution_y, r.resolution_percentage = 1920, 1080, 100; r.film_transparent = True
r.image_settings.file_format = "PNG"; r.image_settings.color_mode = "RGBA"; sc.view_settings.view_transform = "Standard"

if bpy.context.window:
    bpy.context.window.scene = sc
    for area in bpy.context.window.screen.areas:                      # look straight down through the camera
        if area.type == "VIEW_3D": area.spaces[0].region_3d.view_perspective = "CAMERA"
print("CHMESS gears ready", len(TEETH) + len(MIDDLE) + len(BACK))
