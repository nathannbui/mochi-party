# Draws the knitting in k/ from the charts below: python3 dev/knit.py <folder>
# Motifs are SVG masks. yoke.svg and band.svg are rendered at 2x to the .webp files the app uses.
import os,sys
C={
'tree':"""
.....#.....
....###....
...#####...
....###....
...#####...
..#######..
...#####...
..#######..
.#########.
.....#.....
.....#.....""",
'star':"""
...##.##...
...##.##...
.#..#.#..#.
####...####
####.#.####
....###....
####.#.####
####...####
.#..#.#..#.
...##.##...
...##.##...""",
'heart':"""
...........
.##.....##.
####...####
#####.#####
###########
###########
.#########.
..#######..
...#####...
....###....
.....#.....""",
'gift':"""
..##...##..
.#..#.#..#.
..##.#.##..
###########
###########
...........
#####.#####
#####.#####
#####.#####
#####.#####
#####.#####""",
'bell':"""
.....#.....
....###....
...#####...
..#######..
..#######..
..#######..
.#########.
.#########.
###########
...........
....###....""",
'flake':"""
.....#.....
.#..###..#.
..#..#..#..
...#.#.#...
.#..###..#.
#####.#####
.#..###..#.
...#.#.#...
..#..#..#..
.#..###..#.
.....#.....""",
}
C['spark']="""
.....#.....
.....#.....
....###....
....###....
###########
.#########.
..#######..
...#####...
..#######..
..###.###..
.##.....##."""
DEER="""
#.#...#.#......
#.##.##.#......
.#######.......
...###.........
..####.........
#######........
.#######.......
...##########..
...###########.
...##########.#
....#########..
....##.....##..
....##.....##..
....#......##..
....#.......#..""".strip().split('\n')
W,H=10,9
def st(x,y,fill=''):
    a,b=x*W,y*H
    f=f' fill="{fill}"' if fill else ''
    return f'<path{f} d="M{a+.6} {a and b or b}l3.9 4.2v6.6l-3.9-4.2zM{a+W-.6} {b}l-3.9 4.2v6.6l3.9-4.2z"/>'.replace(f'{a and b or b}',str(b))
def svg(w,h,body,extra=''):return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w*W} {h*H}"{extra}>{body}</svg>'
out=sys.argv[1];os.makedirs(out,exist_ok=True)
for n,c in C.items():
    r=c.strip().split('\n');assert len(r)==11 and all(len(x)==11 for x in r),(n,[len(x) for x in r])
    b=''.join(st(x,y) for y,l in enumerate(r) for x,q in enumerate(l) if q=='#')
    open(f'{out}/{n}.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 102">{b}</svg>')
# plain stitches, for the grounds
open(f'{out}/stitch.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">'+''.join(st(0,y,'#fff') for y in(-1,0,1))+'</svg>')
# the yoke: borders, then deer, trees and stars
R,Wo,G,D='#a3182f','#f6faf5','#ffc63d','#0b3b33'
w,h=56,25;g=[[R]*w for _ in range(h)]
for x in range(w):
    g[0][x]=g[24][x]=D
    if x%2:g[1][x]=g[23][x]=D
    if x%4 in(1,2,3):g[3][x]=Wo if x%4!=2 else R
    if x%4==2:g[2][x]=Wo;g[4][x]=G
    if x%4 in(1,2,3):g[21][x]=Wo if x%4!=2 else R
    if x%4==2:g[22][x]=Wo;g[20][x]=G
def put(rows,x0,y0,c):
    for y,l in enumerate(rows):
        for x,q in enumerate(l):
            if q=='#':g[y0+y][(x0+x)%w]=c
put(DEER,1,5,Wo);put([l[::-1] for l in DEER],29,5,Wo)
put(C['tree'].strip().split('\n'),17,7,G);put(C['star'].strip().split('\n'),45,7,Wo)
b=''.join(st(x,y,g[y][x]) for y in range(h) for x in range(w))
open(f'{out}/yoke.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" width="{w*W}" height="{h*H}" viewBox="0 0 {w*W} {h*H}"><rect width="100%" height="100%" fill="#6d0d20"/>{b}</svg>')

# a narrow repeat for the score meter
B="""
rrrrrrrrrrrr
wrwrwrwrwrwr
rrrrrwrrrrrr
rrrrwwwrrrry
rrrwwrwwrryy
rrrrwwwrrrry
rrrrrwrrrrrr
wrwrwrwrwrwr
rrrrrrrrrrrr""".strip().split('\n')
K=dict(r=R,w=Wo,y=G);b=''.join(st(x,y,K[q]) for y,l in enumerate(B) for x,q in enumerate(l))
open(f'{out}/band.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" width="{12*W}" height="{9*H}" viewBox="0 0 {12*W} {9*H}"><rect width="100%" height="100%" fill="#6d0d20"/>{b}</svg>')
