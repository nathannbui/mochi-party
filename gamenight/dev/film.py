# Makes the first screen's film, bg/cups.mp4, from two renders of dev/scenes.py: the lights twinkle one by one, snow drifts, the star glints.
# pip install numpy scipy pillow, then: python3 dev/film.py <cups.png> <cups-unlit.png> bg/cups.mp4 [frames]
import subprocess, sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
lit, dark, out = sys.argv[1:4]; W, H, FPS, N = 720, 1280, 24, 192; todo = int(sys.argv[4]) if len(sys.argv) > 4 else N
load = lambda p: (np.asarray(Image.open(p).convert('RGB').resize((W, H), Image.LANCZOS), np.float32) / 255) ** 2.2
A, B = load(lit), load(dark); D = np.clip(A - B, 0, None); rng = np.random.default_rng(12); tau = 2 * np.pi
# every light that stands clear of the others gets its own rhythm; what it sheds on the scene stays put
g = nd.gaussian_filter(D.max(2), 1); bulb = g > .06; bulb[int(H * .47):] = False
lab, n = nd.label(nd.binary_erosion(bulb, iterations=2)); near = nd.distance_transform_edt(lab == 0, return_distances=False, return_indices=True); lab = lab[near[0], near[1]]
soft = nd.gaussian_filter(nd.binary_dilation(bulb, iterations=5).astype(np.float32), 2)
beat, phase, deep = rng.integers(1, 4, n + 1), rng.uniform(0, tau, n + 1), rng.uniform(.4, 1.05, n + 1)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
# snow: near flakes are bigger, softer and faster. Each flake lands where another began, so the film loops
S = [(rng.uniform(0, W), rng.uniform(0, H), r, a, m, rng.uniform(0, tau), rng.uniform(4, 16)) for r, a, m, k in ((1.5, .5, 1, 60), (2.6, .5, 1, 34), (6, .2, 2, 14)) for _ in range(k)]
def flake(f, x, y, r, a):
    q = int(r * 2.5) + 2; x0, y0 = int(x) - q, int(y) - q; xs, ys = slice(max(x0, 0), max(min(x0 + 2 * q, W), 0)), slice(max(y0, 0), max(min(y0 + 2 * q, H), 0))
    if xs.start < xs.stop and ys.start < ys.stop: f[ys, xs] += (a * np.exp(-(((xx[ys, xs] - x) ** 2 + (yy[ys, xs] - y) ** 2) / r ** 2) ** 1.5))[..., None] * np.array([1, .96, .88], np.float32)
sx, sy = W / 2 - 1, 169
ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '25', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], stdin=subprocess.PIPE)
for i in range(todo):
    t = i / N; w = 1.15 - deep * (.5 + .5 * np.sin(tau * beat * t + phase)) ** 2
    f = B + D * (1 + (nd.gaussian_filter(w[lab].astype(np.float32), 1.5) - 1) * soft)[..., None]
    for x, y, r, a, m, p, s in S: # a third of the height (or two) each loop
        for k in range(3): flake(f, x + s * np.sin(tau * t + p), (y + H / 3 * (k + m * t)) % H, r, a * min(1, .45 + .55 * abs(np.sin(tau * t * 2 + p))))
    b = max(0, np.sin(tau * t)) ** 14 + .7 * max(0, np.sin(tau * t + 2.4)) ** 18
    if b > .01:
        dx, dy = np.abs(xx - sx), np.abs(yy - sy); f += (b * (np.exp(-dx / 16 - dy / 1.3) + np.exp(-dy / 22 - dx / 1.3) + .3 * np.exp(-(dx ** 2 + dy ** 2) / 260)))[..., None] * np.array([1, .85, .55], np.float32) * 1.3
    ff.stdin.write((np.clip(f, 0, 1) ** (1 / 2.2) * 255 + rng.uniform(0, 1, (H, W, 1))).clip(0, 255).astype(np.uint8).tobytes())
ff.stdin.close(); ff.wait(); print(n, 'lights')
