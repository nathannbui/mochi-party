# Renders the photo backgrounds in bg/ with Blender: pip install bpy, then python3 dev/scenes.py <ornaments|forest|tree|snow|cups> <out.png> [scale] [samples]
import bpy, math, random, sys
import numpy as np
from mathutils import Vector, Matrix
name, out = sys.argv[1], sys.argv[2]
unlit = name == 'cups-unlit'; name = name.removesuffix('-unlit')  # the same picture with the tree lights off, for dev/film.py
scale = int(sys.argv[3]) if len(sys.argv) > 3 else 100
samples = int(sys.argv[4]) if len(sys.argv) > 4 else 96
random.seed(7); rng = np.random.default_rng(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = samples; sc.cycles.use_denoising = True
sc.cycles.max_bounces = 6; sc.cycles.sample_clamp_indirect = 6; sc.cycles.caustics_reflective = False; sc.cycles.caustics_refractive = False
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 1920, 1080, scale
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
def sky(c, s): b = w.node_tree.nodes['Background']; b.inputs[0].default_value = (*c, 1); b.inputs[1].default_value = s
def mat(n, color, rough=.5, metal=0, emit=0, coat=0, sub=0):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .04
    if sub: b.inputs['Subsurface Weight'].default_value = sub; b.inputs['Subsurface Radius'].default_value = (.4, .5, .6); b.inputs['Subsurface Scale'].default_value = .05
    if emit: b.inputs['Emission Color'].default_value = (*color, 1); b.inputs['Emission Strength'].default_value = emit
    return m
def link(o): sc.collection.objects.link(o); return o
def mesh(n, v, f, m, smooth=True):
    d = bpy.data.meshes.new(n); d.from_pydata([tuple(x) for x in v], [], [tuple(int(i) for i in x) for x in f]); d.materials.append(m)
    if smooth: d.polygons.foreach_set('use_smooth', [True] * len(d.polygons))
    return d
def ball(r, loc, m, seg=48):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=seg, ring_count=seg // 2); o = bpy.context.object; o.data.materials.append(m); bpy.ops.object.shade_smooth(); return o
def inst(d, loc, rot=(0, 0, 0), s=1):
    o = bpy.data.objects.new(d.name, d); o.location = loc; o.rotation_euler = rot; o.scale = (s, s, s) if isinstance(s, (int, float)) else s; return link(o)
def noise_bump(m, sc_=4, strength=.4, dist=.1, detail=8, stretch=None):
    t = m.node_tree; n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = sc_; n.inputs['Detail'].default_value = detail
    c = t.nodes.new('ShaderNodeTexCoord'); mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch or (1, 1, 1)
    t.links.new(c.outputs['Object'], mp.inputs[0]); t.links.new(mp.outputs[0], n.inputs['Vector'])
    b = t.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = strength; b.inputs['Distance'].default_value = dist
    t.links.new(n.outputs[0], b.inputs['Height']); t.links.new(b.outputs[0], t.nodes['Principled BSDF'].inputs['Normal']); return n
def area(loc, target, size, power, color):
    l = bpy.data.lights.new('a', 'AREA'); l.size = size; l.energy = power; l.color = color; o = link(bpy.data.objects.new('a', l)); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o
def camera(loc, target, lens, focus, f):
    c = bpy.data.cameras.new('c'); c.lens = lens; c.dof.use_dof = f > 0; c.dof.focus_distance = focus; c.dof.aperture_fstop = f or 8; o = link(bpy.data.objects.new('c', c)); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); sc.camera = o; return o
def needles(paths, per, length, width, droop=.0):
    """a cloud of thin tapered needles along line segments"""
    V, F = [], []; k = 0
    for a, b in paths:
        a, b = np.array(a), np.array(b); d = b - a; L = np.linalg.norm(d); d = d / L; n = max(3, int(per * L))
        u = np.cross(d, [0, 0, 1.]); u = u / (np.linalg.norm(u) + 1e-6); q = np.cross(u, d)
        for i in range(n):
            t = i / n; ang = rng.uniform(0, 2 * math.pi); side = math.cos(ang) * u + math.sin(ang) * q * .75
            v = d * rng.uniform(.45, .8) + side * .85; v /= np.linalg.norm(v); l = length * rng.uniform(.75, 1.15) * (1 - .35 * t); p = a + d * L * t
            s = np.cross(v, [0.3, 0.2, 1.]); s = s / np.linalg.norm(s) * width; h = np.cross(v, s)
            m_ = p + v * l * .5 + np.array([0, 0, -droop * l]); V += [p - s * .5, p + s * .5, m_ + s, m_ - s, m_ + h * .7, p + v * l]
            F += [(k, k + 1, k + 2, k + 3), (k, k + 4, k + 3), (k + 1, k + 2, k + 4), (k + 3, k + 4, k + 5), (k + 4, k + 2, k + 5), (k + 3, k + 5, k + 2)]; k += 6
    return V, F
def spray(length=1., twigs=9, bend=.12):
    """the stem lines of one flat fir branch pointing along +x"""
    P = []; z = lambda x: -bend * x * x; pts = [np.array([length * i / 8, 0, z(length * i / 8)]) for i in range(9)]; P += list(zip(pts[:-1], pts[1:]))
    for i in range(twigs):
        t = .12 + .82 * i / twigs
        for s in (-1, 1):
            a = np.array([length * t, 0, z(length * t)]); l = length * (.5 * (1 - t) + .1) * rng.uniform(.85, 1.1); ang = math.radians(rng.uniform(42, 55))
            b = a + np.array([math.cos(ang) * l, s * math.sin(ang) * l, -bend * l * .7]); P.append((a, b))
            if l > .28 * length:
                for tt in (.35, .6):
                    c = a + (b - a) * tt
                    for s2 in (-1, 1): an = s * ang + s2 * .7; P.append((c, c + np.array([math.cos(an), math.sin(an), -.1]) * l * .32))
    return P
green = mat('fir', (.018, .075, .03), .55); noise_bump(green, 30, .1)
bark = mat('bark', (.05, .028, .015), .9)
def snowy(n, base, lo=.25, hi=.6):
    m = mat(n, base, .6); t = m.node_tree; b = t.nodes['Principled BSDF']; g = t.nodes.new('ShaderNodeNewGeometry'); x = t.nodes.new('ShaderNodeSeparateXYZ'); r = t.nodes.new('ShaderNodeMapRange'); mx = t.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'
    ns = t.nodes.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value = 3; ad = t.nodes.new('ShaderNodeMath'); ad.operation = 'ADD'; sb = t.nodes.new('ShaderNodeMath'); sb.operation = 'SUBTRACT'; sb.inputs[1].default_value = .5
    t.links.new(g.outputs['Normal'], x.inputs[0]); t.links.new(ns.outputs[0], sb.inputs[0]); t.links.new(x.outputs['Z'], ad.inputs[0]); t.links.new(sb.outputs[0], ad.inputs[1]); t.links.new(ad.outputs[0], r.inputs['Value'])
    r.inputs['From Min'].default_value = lo; r.inputs['From Max'].default_value = hi; t.links.new(r.outputs[0], mx.inputs['Factor']); mx.inputs[6].default_value = (*base, 1); mx.inputs[7].default_value = (.85, .9, 1, 1); t.links.new(mx.outputs[2], b.inputs['Base Color']); return m
def ornament(r, loc, m, cap, tilt=(.2, .1, 0)):
    ball(r, loc, m, 96); d = Matrix.Rotation(tilt[0], 3, 'X') @ Matrix.Rotation(tilt[1], 3, 'Y') @ Vector((0, 0, 1))
    bpy.ops.mesh.primitive_cylinder_add(radius=r * .2, depth=r * .22, location=Vector(loc) + d * r * 1.06, rotation=tilt, vertices=40); o = bpy.context.object; o.data.materials.append(cap); b = o.modifiers.new('b', 'BEVEL'); b.width = r * .03
    bpy.ops.mesh.primitive_torus_add(major_radius=r * .12, minor_radius=r * .018, location=Vector(loc) + d * r * 1.27, rotation=(tilt[0] + 1.57, tilt[1], .4)); bpy.context.object.data.materials.append(cap)
WARM = [(1, .56, .18), (1, .62, .25), (1, .5, .13)]
def bokeh(n, x, y, z, r, power, colors=WARM):
    ms = [mat('l%d' % i, c, emit=power) for i, c in enumerate(colors)]; d = []
    for m in ms: o = ball(1, (0, 0, -99), m, 12); d.append(o.data); bpy.data.objects.remove(o)
    for i in range(n): inst(rng.choice(d), (rng.uniform(*x), rng.uniform(*y), rng.uniform(*z)), s=r * rng.uniform(.7, 1.3))
def snowfield(size, res, amp, m, f=None):
    xs = np.linspace(-size, size, res); V = []; o = rng.uniform(0, 6, 8)
    for y in xs:
        for x in xs: V.append((x, y, amp * (math.sin(x * .13 + o[0]) * math.cos(y * .11 + o[1]) + .45 * math.sin(x * .37 + y * .21 + o[2]) + .16 * math.sin(x * .9 - y * .7 + o[3])) + (f(x, y) if f else 0)))
    F = [(j * res + i, j * res + i + 1, (j + 1) * res + i + 1, (j + 1) * res + i) for j in range(res - 1) for i in range(res - 1)]; return inst(mesh('ground', V, F, m), (0, 0, 0))
snow = mat('snow', (.86, .9, .96), .5, sub=.35); noise_bump(snow, 9, .25, .04)

if name in ('ornaments', 'snow'):
    day = name == 'snow'; sky((.62, .74, .9) if day else (.03, .035, .05), .75 if day else .25)
    if day: snowfield(14, 260, .02, snow)
    else:
        wood = mat('wood', (.09, .035, .015), .32); n = noise_bump(wood, 3, .25, .02, 10, (1, 14, 1)); t = wood.node_tree; r = t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = (.028, .011, .005, 1); r.color_ramp.elements[1].color = (.2, .085, .036, 1); r.color_ramp.elements[0].position = .32; r.color_ramp.elements[1].position = .7
        t.links.new(n.outputs[0], r.inputs[0]); t.links.new(r.outputs[0], t.nodes['Principled BSDF'].inputs['Base Color'])
        for i in range(-9, 14):
            bpy.ops.mesh.primitive_cube_add(size=1, location=(0, i * .72, -.06)); o = bpy.context.object; o.scale = (26, .7, .12); bpy.ops.object.transform_apply(location=False); o.data.materials.append(wood); b = o.modifiers.new('b', 'BEVEL'); b.width = .015; b.segments = 3
    gold = mat('gold', (.9, .52, .14), .16, 1); red = mat('red', (.42, .008, .018), .13, .55, coat=1); matte = mat('matte', (.5, .012, .025), .42, .3); white = mat('white', (.86, .82, .76), .2, .1, coat=.6); deep = mat('deep', (.01, .12, .07), .15, .6, coat=1)
    z = -.03 if day else 0
    for r, x, y, m in [(.52, 2.55, .1, red), (.38, 3.42, -.28, gold), (.3, 1.78, -.42, white if not day else gold), (.44, 3.6, .75, matte), (.34, 2.1, 1.0, deep if not day else white), (.5, -3.3, .5, matte), (.32, -2.55, -.1, gold), (.25, -3.75, -.5, red)]:
        ornament(r, (x, y, r + z), m, gold, (rng.uniform(-.9, .3), rng.uniform(-.7, .7), 0))
    for i in range(3):
        d = mesh('spray%d' % i, *needles(spray(1.5, 10), 70, .13, .0045), snowy('fs', (.02, .085, .035), .35, .8) if day else green)
        for k in range(5):
            s = 1 if k % 2 else -1; inst(d, (s * rng.uniform(2.3, 4.2), rng.uniform(-.1, 1.5), rng.uniform(.12, .3)), (rng.uniform(-.2, .2), rng.uniform(-.05, .12), rng.uniform(0, 6.28)), rng.uniform(.9, 1.3))
    if day: bokeh(70, (-16, 16), (16, 22), (.3, 9), .09, 14, [(1, .72, .4), (1, .8, .55), (.7, .85, 1)]); area((-5, -3, 7), (0, 0, 0), 5, 650, (1, .93, .82))
    else:
        bokeh(150, (-14, 14), (11, 19), (-.2, 9), .06, 60); bokeh(30, (-12, 12), (10, 16), (0, 8), .06, 45, [(1, .1, .07), (.15, .8, .3)])
        area((-4, -3, 5), (1, 0, 0), 3, 330, (1, .8, .6)); area((5, 3, 3), (1, 0, 0), 2, 180, (1, .62, .35))
    camera((0, -6.2, 1.25), (0, 1, .98), 38, 6.0, .13 if not day else .16)
if name == 'tree':
    sky((.02, .03, .035), .3); ds = [mesh('s%d' % i, *needles(spray(1.25, 11, .2), 85, .12, .0042), green) for i in range(4)]
    for i in range(150):
        x, zz = rng.uniform(-3.6, 3.6), rng.uniform(-2.2, 2.2); inst(rng.choice(ds), (x, rng.uniform(.5, 1.9), zz + .35), (rng.uniform(-.5, .5), rng.uniform(.25, .7), -math.pi / 2 + rng.uniform(-.9, .9)), rng.uniform(.85, 1.25))
    bulb = mat('bulb', (1, .6, .22), emit=26); red = mat('red', (.42, .008, .018), .13, .55, coat=1); gold = mat('gold', (.9, .52, .14), .16, 1)
    for i in range(75):
        x, zz, y = rng.uniform(-3.4, 3.4), rng.uniform(-2, 2), rng.uniform(-.7, 1.2); ball(.022, (x, y, zz), bulb, 16)
        if i % 3 == 0: l = bpy.data.lights.new('p', 'POINT'); l.energy = 22; l.color = (1, .62, .28); l.shadow_soft_size = .03; link(bpy.data.objects.new('p', l)).location = (x, y - .07, zz)
    for r, x, y, zz, m in [(.36, 2.5, -.75, -.72, red), (.27, 1.75, -.6, .95, gold), (.3, -2.65, -.7, .62, red), (.25, -2.0, -.6, -1.02, gold), (.2, .2, -.4, -1.25, red)]: ornament(r, (x, y, zz), m, gold, (0, .05, 0))
    area((-3, -5, 3), (0, 0, 0), 4, 420, (1, .82, .62)); area((4, -4, 0), (0, 0, 0), 2, 60, (1, .5, .4)); camera((0, -6, 0), (0, 0, 0), 45, 5.3, .17)
if name == 'forest':
    sky((.055, .11, .23), .55); fs = snowy('firsnow', (.012, .045, .03), .1, .45)
    cl = lambda x, y: .9 * min(1, max(0, (abs(x) - 5) / 12)) * 2.2
    g = snowfield(70, 420, .42, snow, cl); H = lambda x, y: sc.ray_cast(bpy.context.evaluated_depsgraph_get(), (x, y, 50), (0, 0, -1))[1].z
    bpy.context.view_layer.update(); branches = [needles(spray(1, 6, .3), 46, .13, .016, .2) for _ in range(3)]
    trees = []
    for t in range(4):
        V, F, k = [], [], 0; h = 1.
        for lay in range(24):
            u = lay / 24; rad = .3 * (1 - u) ** .85 + .03; zc = .1 + .88 * u; nb = max(4, int(10 * (1 - u) + 4))
            for b in range(nb):
                v, f = branches[int(rng.integers(3))]; v = np.array(v) * rad * rng.uniform(.85, 1.15); a = 2 * math.pi * (b + rng.uniform(-.3, .3)) / nb + lay * .7; c, s = math.cos(a), math.sin(a); tilt = -.28 + .5 * u
                x, y, z = v[:, 0], v[:, 1], v[:, 2] + v[:, 0] * tilt; V.append(np.stack([x * c - y * s, x * s + y * c, z + zc], 1)); F.append(np.array([q if len(q) == 4 else (*q, -1) for q in f]) + np.where(np.array([q if len(q) == 4 else (*q, -10**9) for q in f]) < 0, 0, k)); k += len(v)
        V = np.concatenate(V); F = [tuple(q) if q[3] >= 0 else tuple(q[:3]) for q in np.concatenate(F)]; d = mesh('tree%d' % t, V, F, fs); trees.append(d)
    bpy.ops.mesh.primitive_cone_add(radius1=.018, radius2=.004, depth=.95, location=(0, 0, -99)); trunk = bpy.context.object.data; trunk.materials.append(bark)
    spots = []
    for i in range(1500):
        y = rng.uniform(-3, 60); x = rng.uniform(-10 - y * .75, 10 + y * .75)
        if abs(x) < 4.6 + max(0, 10 - y) * .12 and y < 34: continue
        if any((x - a) ** 2 + (y - b) ** 2 < 4.4 for a, b in spots): continue
        spots.append((x, y)); s = rng.uniform(4.5, 9); z = H(x, y) - .1; inst(rng.choice(trees), (x, y, z), (0, 0, rng.uniform(0, 6.28)), (s * rng.uniform(.85, 1.1), s, s)); inst(trunk, (x, y, z + s * .46), s=s)
        if len(spots) > 330: break
    log = mat('log', (.075, .032, .014), .8); noise_bump(log, 6, .5, .05, 6, (1, 1, 8)); glow = mat('glow', (1, .52, .16), emit=9); cx, cy = 1.9, 17; cz = H(cx, cy) - .1
    def box(l, s, m, rot=(0, 0, 0)): bpy.ops.mesh.primitive_cube_add(size=1, location=(cx + l[0], cy + l[1], cz + l[2]), rotation=rot); o = bpy.context.object; o.scale = s; o.data.materials.append(m); b = o.modifiers.new('b', 'BEVEL'); b.width = .04; b.segments = 3; return o
    for i in range(8): bpy.ops.mesh.primitive_cylinder_add(radius=.17, depth=4.4, location=(cx, cy, cz + .2 + i * .31), rotation=(0, 1.5708, 0)); bpy.context.object.data.materials.append(log); bpy.ops.mesh.primitive_cylinder_add(radius=.17, depth=3.2, location=(cx - 2, cy + 1.4, cz + .2 + i * .31), rotation=(1.5708, 0, 0)); bpy.context.object.data.materials.append(log); bpy.ops.mesh.primitive_cylinder_add(radius=.17, depth=3.2, location=(cx + 2, cy + 1.4, cz + .2 + i * .31), rotation=(1.5708, 0, 0)); bpy.context.object.data.materials.append(log)
    A, B = (-2.2, 0), (2.2, 0); V = [(cx + x, cy + y, cz + z) for y in (-.05, 2.9) for x, z in ((-2.1, 2.55), (2.1, 2.55), (0, 4.3))]; inst(mesh('gable', V, [(0, 1, 2), (3, 5, 4)], log, False), (0, 0, 0))
    for s in (-1, 1): box((s * 1.28, 1.4, 3.42), (3.35, 3.9, .3), snow, (0, s * .69, 0)); box((s * 1.24, 1.4, 3.24), (3.3, 3.75, .1), log, (0, s * .69, 0))
    for x in (-1.3, 1.3):
        box((x, -.2, 1.45), (.85, .06, .85), glow); box((x, -.25, 1.45), (.05, .06, .9), log); box((x, -.25, 1.45), (.9, .06, .05), log); box((x, -.27, .98), (1.1, .2, .1), snow)
        a = area((cx + x, cy - .4, cz + 1.45), (cx + x, cy - 5, cz - .6), .8, 120, (1, .55, .2))
    box((0, -.2, 1.0), (.8, .1, 1.9), mat('door', (.2, .01, .015), .5)); box((1.1, 1.6, 4.2), (.55, .55, 1.6), mat('stone', (.12, .11, .11), .9)); box((1.1, 1.6, 5.05), (.68, .68, .18), snow)
    bulb = mat('bulb', (1, .6, .2), emit=30)
    for s in (-1, 1):
        for i in range(15): t = i / 14; ball(.035, (cx + s * 2.42 * (1 - t), cy - .62, cz + 2.28 + t * 2.0), bulb, 10)
    f = link(bpy.data.objects.new('moon', bpy.data.lights.new('moon', 'SUN'))); f.data.energy = 1.1; f.data.color = (.62, .76, 1); f.data.angle = .02; f.rotation_euler = (.85, .15, -.7)
    flake = mat('flake', (.9, .94, 1), .6, emit=.12); o = ball(1, (0, 0, -99), flake, 8)
    for i in range(900): y = rng.uniform(-9, 20); inst(o.data, (rng.uniform(-9, 9) * (1 + max(0, y) * .05), y, rng.uniform(.2, 10)), s=rng.uniform(.01, .024))
    v = w.node_tree.nodes; sc.world.mist_settings.use_mist = False
    camera((-.6, -11.5, 2.5), (-5.9, 14, 3.4), 36, 26, 1.8)
if name == 'cups':  # the first screen: a tower of cups on a felt game table
    sc.render.resolution_x, sc.render.resolution_y = 1080, 1920; sky((.02, .035, .03), .3)
    def lathe(profile, m, seg=128):
        k = len(profile); V = [(r * math.cos(a), r * math.sin(a), z) for a in (2 * math.pi * i / seg for i in range(seg)) for r, z in profile]
        return mesh('lathe', V, [(i * k + j, ((i + 1) % seg) * k + j, ((i + 1) % seg) * k + j + 1, i * k + j + 1) for i in range(seg) for j in range(k - 1)], m)
    felt = mat('felt', (.006, .05, .031), .95); noise_bump(felt, 60, .5, .012, 12); b = felt.node_tree.nodes['Principled BSDF']; b.inputs['Sheen Weight'].default_value = .5; b.inputs['Sheen Roughness'].default_value = .5; b.inputs['Sheen Tint'].default_value = (.2, .8, .5, 1)
    bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0)); bpy.context.object.data.materials.append(felt)
    gold = mat('gold', (.9, .52, .14), .15, 1); red = mat('red', (.42, .008, .018), .13, .55, coat=1); deep = mat('deep', (.01, .12, .07), .15, .6, coat=1); matte = mat('matte', (.8, .42, .1), .4, .9)
    plastic = mat('plastic', (.56, .008, .016), .24, 0, coat=.5, sub=.08)
    R = lambda z: .43 - .125 * z  # upside down: wide rim on the table
    prof = [(R(0) - .02, .0), (R(0) + .012, .0), (R(0) + .026, .018), (R(0) + .022, .04), (R(0) + .002, .05)]
    for z in np.linspace(.07, .95, 90): prof.append((R(z) + (.009 if .3 < z < .34 or .66 < z < .7 or z > .83 else 0) - (.006 if .1 < z < .13 else 0), z))
    prof += [(.315, .975), (.3, .985), (.28, .985), (.268, .975), (.262, .95), (.255, .935), (.0005, .935)]
    cup = lathe(prof, plastic)
    for row, n in enumerate((3, 2, 1)):
        for i in range(n): inst(cup, ((i - (n - 1) / 2) * .915 + rng.uniform(-.012, .012), rng.uniform(-.03, .03), row * .99), (0, 0, rng.uniform(0, 6)))
    P = [(math.sin(i * math.pi / 5) * (.36 if i % 2 == 0 else .165), math.cos(i * math.pi / 5) * (.36 if i % 2 == 0 else .165)) for i in range(10)]
    V = [(x, y, z) for y in (-.03, .03) for x, z in P] + [(0, -.12, 0), (0, .12, 0)]; F = [(i, (i + 1) % 10, 20) for i in range(10)] + [(10 + (i + 1) % 10, 10 + i, 21) for i in range(10)] + [(i, 10 + i, 10 + (i + 1) % 10, (i + 1) % 10) for i in range(10)]
    o = inst(mesh('star', V, F, gold, False), (0, 0, 3.24), (0, 0, .22)); m = o.modifiers.new('b', 'BEVEL'); m.width = .014; m.segments = 3
    for r, x, y, m in [(.36, -1.72, .35, gold), (.27, -1.62, -.72, red), (.42, 1.78, .5, red), (.25, 1.5, -.62, gold), (.2, 2.02, -.35, deep), (.3, -2.3, 1.1, deep), (.17, -1.12, -.95, matte)]: ornament(r, (x, y, r), m, gold, (rng.uniform(-.8, .2), rng.uniform(-.7, .7), 0))
    ds = [mesh('spray%d' % i, *needles(spray(1.4, 10), 80, .13, .0045), green) for i in range(3)]
    for k in range(18): s = 1 if k % 2 else -1; inst(ds[k % 3], (s * rng.uniform(1.5, 2.6), rng.uniform(.2, 1.7), rng.uniform(.08, .3)), (rng.uniform(-.2, .2), rng.uniform(-.1, .1), (0 if s < 0 else math.pi) + rng.uniform(-1.2, 1.2) + math.pi), rng.uniform(.8, 1.15))
    bokeh(150, (-9, 9), (7, 20), (.5, 11), .055, 11, [(1, .4, .08), (1, .48, .13), (1, .3, .05)]); bokeh(60, (-6, 6), (5, 9), (.4, 6.5), .03, 14, [(1, .42, .1)]); bokeh(16, (-8, 8), (8, 14), (.6, 9), .055, 9, [(1, .03, .02)])
    for k in range(70): inst(ds[k % 3], (rng.uniform(-6, 6), rng.uniform(4.5, 6.5), rng.uniform(.1, 6.5)), (rng.uniform(-.5, .5), rng.uniform(.3, .8), -math.pi / 2 + rng.uniform(-1, 1)), rng.uniform(1.3, 1.9))
    area((0, 1.5, 7), (0, 6, 3), 4, 260, (1, .7, .42)); area((-1.6, -6, 4.4), (0, 0, 3.3), .9, 60, (1, .9, .75))
    area((-3.6, -4, 5.5), (0, 0, 1.4), 2.6, 420, (1, .86, .7)); area((4.5, 2.5, 4), (0, 0, 1.6), 1.6, 330, (1, .66, .38)); area((3.4, -5, 1.8), (0, 0, 1.2), 1.2, 45, (.75, 1, .9))
    camera((0, -9.4, 2.05), (0, 0, 1.3), 34.5, 9.0, .2); sc.camera.data.shift_y = -.135  # the tower stands in the upper half, the buttons go on the table below
if unlit:
    for m in bpy.data.materials:
        if m.use_nodes and 'Principled BSDF' in m.node_tree.nodes: m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0
        for n in m.node_tree.nodes if m.use_nodes else []:
            if n.type == 'EMISSION': n.inputs['Strength'].default_value = 0
sc.render.image_settings.file_format = 'PNG'; sc.render.filepath = out; bpy.ops.render.render(write_still=True)
