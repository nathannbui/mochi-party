# Renders the Fortune Wheel in w/ with Blender: pip install bpy scipy pillow fonttools brotli, then python3 dev/wheel.py <out folder> [scale] [samples]
# face.webp turns (even light from every side), blur.webp is the same face at speed, shine.webp stays still on top
# (gold rim, reflections, shadow), and pointer.webp is the flipper. The segments must match SEGS in api/state.mjs.
import bpy, math, os, sys, tempfile
import numpy as np
from PIL import Image
from scipy import ndimage
from fontTools.ttLib import TTFont
out = sys.argv[1]; scale = int(sys.argv[2]) if len(sys.argv) > 2 else 100; samples = int(sys.argv[3]) if len(sys.argv) > 3 else 128
here = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); tmp = tempfile.mkdtemp(); os.makedirs(out, exist_ok=True)
f = TTFont(here + '/f/bvp-latin-800.woff2'); f.flavor = None; f.save(tmp + '/b.ttf')
SEGS = [500, 900, 700, 'bankrupt', 650, 300, 800, 'lose', 550, 350, 1000, 450, 600, 750, 'bankrupt', 400, 850, 250, 700, 950]
HUES = [(.72, .012, .045), (.9, .2, .006), (.006, .27, .12), (.012, .17, .68), (.21, .045, .52), (.95, .5, .012)]
N = len(SEGS); A = 2 * math.pi / N; P = lambda r, a, z=0: (r * math.sin(a), r * math.cos(a), z)

def fresh(res, ortho, world):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = samples; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 8
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = *res, scale; sc.render.film_transparent = True
    sc.view_settings.view_transform = 'Standard'; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = ortho; o = bpy.data.objects.new('c', c); o.location = (0, 0, 10); sc.collection.objects.link(o); sc.camera = o
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; t = w.node_tree; bg = t.nodes['Background']
    if world == 'even':  # brightness depends on height only, so the picture looks right at every angle
        g = t.nodes.new('ShaderNodeNewGeometry'); x = t.nodes.new('ShaderNodeSeparateXYZ'); r = t.nodes.new('ShaderNodeValToRGB'); m = t.nodes.new('ShaderNodeMath'); m.operation = 'ABSOLUTE'
        tc = t.nodes.new('ShaderNodeTexCoord'); t.links.new(tc.outputs['Generated'], x.inputs[0]); t.links.new(x.outputs['Z'], r.inputs[0])
        e = r.color_ramp.elements; e[0].position = 0; e[0].color = (.05, .04, .035, 1); e[1].position = 1; e[1].color = (.2, .2, .215, 1)
        for p, v in ((.28, .12), (.42, 3.4), (.62, 3.8), (.78, .5)): q = e.new(p); q.color = (v, v * .97, v * .9, 1)
        t.links.new(r.outputs[0], bg.inputs[0])
    else: bg.inputs[0].default_value = (.13, .105, .085, 1)
    return sc
def mat(n, c, rough, metal=0, coat=0, flake=0):
    m = bpy.data.materials.new(n); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .03
    if flake:  # tiny flecks of metal in the paint
        v = t.nodes.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = 60; tc = t.nodes.new('ShaderNodeTexCoord'); t.links.new(tc.outputs['Object'], v.inputs['Vector'])
        mx = t.nodes.new('ShaderNodeMix'); mx.data_type = 'VECTOR'; mx.inputs['Factor'].default_value = flake; g = t.nodes.new('ShaderNodeNewGeometry'); t.links.new(g.outputs['Normal'], mx.inputs[4])
        s = t.nodes.new('ShaderNodeVectorMath'); s.operation = 'MULTIPLY_ADD'; s.inputs[1].default_value = (2, 2, 2); s.inputs[2].default_value = (-1, -1, 0); t.links.new(v.outputs['Color'], s.inputs[0]); t.links.new(s.outputs[0], mx.inputs[5])
        nn = t.nodes.new('ShaderNodeVectorMath'); nn.operation = 'NORMALIZE'; t.links.new(mx.outputs[1], nn.inputs[0]); t.links.new(nn.outputs[0], b.inputs['Normal'])
    return m
def add(o, m, bevel=0, seg=4):
    o.data.materials.append(m)
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = seg; b.limit_method = 'ANGLE'
    if o.type == 'MESH': o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons)); o.data.set_sharp_from_angle(angle=.6)
    return o
def plate(pts, z, h, m, bevel):
    k = len(pts); v = [(x, y, z) for x, y in pts] + [(x, y, z + h) for x, y in pts]
    fs = [tuple(range(k, 2 * k)), tuple(reversed(range(k)))] + [(i, (i + 1) % k, k + (i + 1) % k, k + i) for i in range(k)]
    if sum(pts[i][0] * pts[(i + 1) % k][1] - pts[(i + 1) % k][0] * pts[i][1] for i in range(k)) < 0: fs = [tuple(reversed(q)) for q in fs]
    d = bpy.data.meshes.new('p'); d.from_pydata(v, [], fs); o = bpy.data.objects.new('p', d); bpy.context.scene.collection.objects.link(o); return add(o, m, bevel)
def lathe(profile, m, seg=360):
    k = len(profile); v = [(r * math.cos(a), r * math.sin(a), z) for a in (2 * math.pi * i / seg for i in range(seg)) for r, z in profile]
    fs = [(i * k + j, ((i + 1) % seg) * k + j, ((i + 1) % seg) * k + j + 1, i * k + j + 1) for i in range(seg) for j in range(k - 1)]
    d = bpy.data.meshes.new('l'); d.from_pydata(v, [], [tuple(reversed(q)) for q in fs]); o = bpy.data.objects.new('l', d); bpy.context.scene.collection.objects.link(o)
    d.materials.append(m); d.polygons.foreach_set('use_smooth', [True] * len(d.polygons)); return o
arc = lambda r0, r1, z, h, n=24: [(r0 + (r1 - r0) * (1 - math.cos(math.pi * i / n)) / 2, z + h * math.sin(math.pi * i / n) ** .7) for i in range(n + 1)]
def light(loc, sx, sy, power, color=(1, 1, 1)):
    from mathutils import Vector
    l = bpy.data.lights.new('a', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y, l.energy, l.color = sx, sy, power, color; o = bpy.data.objects.new('a', l); o.location = loc; o.rotation_euler = (-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.collection.objects.link(o)
def render(n):
    p = f'{tmp}/{n}.png'; bpy.context.scene.render.filepath = p; bpy.ops.render.render(write_still=True); return np.asarray(Image.open(p).convert('RGBA')).astype(float) / 255
def save(a, n, q=88): Image.fromarray((np.clip(a, 0, 1) * 255).round().astype('uint8'), 'RGBA').save(f'{out}/{n}.webp', quality=q, method=6)
GOLD = (.83, .43, .1); STAR = [(math.sin(i * math.pi / 5) * (.36 if i % 2 == 0 else .16), math.cos(i * math.pi / 5) * (.36 if i % 2 == 0 else .16)) for i in range(10)]

# ---- the turning face
fresh((1200, 1200), 5.2, 'even')
gold = mat('gold', GOLD, .2, 1); chrome = mat('chrome', (.93, .9, .84), .07, 1); black = mat('black', (.006, .005, .006), .25, 0, 1, .12); silver = mat('silver', (.78, .78, .8), .28, .85, .6, .1); red = mat('red', (.55, .006, .022), .22, .3, 1, .1)
cream = mat('cream', (.93, .9, .82), .3, 0, .7); ink = mat('ink', (.012, .02, .018), .3, 0, .7); paints = [mat('h%d' % i, c, .3, .35, 1, .13) for i, c in enumerate(HUES)]
font = bpy.data.fonts.load(tmp + '/b.ttf'); hue = 0
plate([P(2.42, i * math.pi / 90)[:2] for i in range(180)], -.1, .08, mat('under', (.02, .015, .01), .5), 0)
for i, v in enumerate(SEGS):
    bad = isinstance(v, str); h = hue % 6
    if not bad: hue += 1
    m = black if v == 'bankrupt' else silver if v == 'lose' else paints[h]; g = .012
    pts = [P(r, a)[:2] for r, a in [(.5, i * A + g / .5), (2.28, i * A + g / 2.28)] + [(2.28, i * A + g / 2.28 + (A - 2 * g / 2.28) * k / 12) for k in range(1, 13)] + [(.5, (i + 1) * A - g / .5)]]
    plate(pts, 0, .05, m, .03)
    a = i * A; n = (math.cos(a) * .019, -math.sin(a) * .019); plate([(P(r, a)[0] + s * n[0], P(r, a)[1] + s * n[1]) for r, s in ((.5, 1), (2.3, 1), (2.3, -1), (.5, -1))], 0, .085, gold, .009)
    t = 'BANKRUPT' if v == 'bankrupt' else 'LOSE TURN' if v == 'lose' else '$%d' % v; r = 216; mid = (i + .5) * A
    for j, ch in enumerate(t):
        s = 21 - j * .9 if bad else 26 if ch == '$' else [0, 40, 36, 32, 28][j] * (.86 if v == 1000 else 1); r -= s * (.86 if bad else .9)
        if ch == ' ': r += s * .4; continue
        c = bpy.data.curves.new('t', 'FONT'); c.body = ch; c.font = font; c.size = s / 100 * (1.12 if bad else 1.28); c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.extrude = .02; c.bevel_depth = .009; c.bevel_resolution = 3
        c.materials.append(ink if v == 'lose' or (not bad and h == 5) else cream); o = bpy.data.objects.new('t', c); o.location = P((r + s * .1) / 100, mid, .07); o.rotation_euler = (0, 0, -mid); bpy.context.scene.collection.objects.link(o)
lathe(arc(2.27, 2.45, -.02, .1), gold)
for i in range(N):
    x, y, _ = P(2.36, i * A); lathe([(.075, .05), (.07, .12), (.045, .15)], chrome, 40).location = (x, y, 0)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.068, location=(x, y, .2), segments=40, ring_count=20); add(bpy.context.object, chrome)
lathe(arc(.5, .64, .02, .14), gold); lathe([(.53, .06), (.5, .1), (.42, .15), (.3, .185), (.15, .2), (0.001, .205)], red); plate(STAR, .17, .12, gold, .055)
face = render('face'); save(face, 'face')
pm = face * np.array([1, 1, 1, 0]) + 0; pm[..., :3] = face[..., :3] * face[..., 3:]; pm[..., 3] = face[..., 3]
b = np.zeros_like(pm); K = 61
for k in range(K): b += ndimage.rotate(pm, (k / (K - 1) - .5) * 15, axes=(0, 1), reshape=False, order=1)
b /= K; b[..., :3] /= np.maximum(b[..., 3:], 1e-3); save(b, 'blur', 80)

# ---- what stays still: reflections, the rim and its shadow
def studio():
    light((-3.2, 4.2, 5), 3.4, 1.1, 420, (1, .95, .86)); light((4.6, 1.5, 4), .8, 3.4, 170, (1, .86, .7)); light((0, -5, 3.2), 5, .5, 90, (.75, .86, 1)); light((-4.6, -1.6, 3), .5, 3, 70)
fresh((1200, 1200), 5.2, 'studio'); studio()
lathe([(2.42 * k / 60 + .001, .38 * (1 - (k / 60) ** 2)) for k in range(61)][::-1], mat('glass', (0, 0, 0), .27)); shine = render('shine')
fresh((1200, 1200), 5.2, 'studio'); studio(); rim = lathe([(2.405, 0), (2.41, .12), (2.425, .17), (2.45, .19), (2.47, .17), (2.48, .14)] + arc(2.48, 2.585, .1, .12), mat('rim', GOLD, .13, 1)); ring = render('rim')
H = shine.shape[0]; yy, xx = np.mgrid[:H, :H]; R = lambda dx, dy: np.hypot(xx - H / 2 - dx, yy - H / 2 - dy) / H * 5.2
gl = np.clip(shine[..., :3].max(2) - .05, 0, 1) * .7 * (R(0, 0) < 2.41); sh = np.clip((R(0, H * .012) - 2.24) / .2, 0, 1) ** 1.5 * .6 * (R(0, 0) < 2.45); sh = np.maximum(sh, .16 * np.clip((yy / H - .45) * 1.6, 0, 1) * (R(0, 0) < 2.41))
al = gl + sh * (1 - gl); col = np.where(al[..., None] > 0, (gl / np.maximum(al, 1e-4))[..., None], 1) * np.array([1, .98, .94]); ra = ring[..., 3:]
al2 = ra + al[..., None] * (1 - ra); save(np.dstack([(ring[..., :3] * ra + col * al[..., None] * (1 - ra)) / np.maximum(al2, 1e-4), al2]), 'shine')

# ---- the flipper that clicks over the pegs
fresh((320, 400), 4, 'studio'); light((-2.5, 3, 4), 2.4, 1.2, 330, (1, .95, .86)); light((3, 0, 3), .6, 3, 120, (1, .86, .7)); light((0, -4, 3), 3, .5, 50, (.75, .86, 1))
def drop(k): return [(k * 1.28 * math.cos(a), .72 + k * 1.0 * math.sin(a)) for a in [math.radians(-14 + 208 * i / 40) for i in range(41)]] + [(-.13 * k, -1.82 - (k - 1) * .5), (.13 * k, -1.82 - (k - 1) * .5)]
plate(drop(1), 0, .3, mat('g', GOLD, .15, 1), .1); plate(drop(.8), .2, .2, mat('r', (.6, .006, .025), .16, .2, 1), .09)
o = lathe([(.42, .36), (.41, .46), (.34, .54), (.2, .58), (.001, .59)], mat('g2', GOLD, .12, 1), 80); o.location = (0, .78, 0); save(render('pointer'), 'pointer', 92)
