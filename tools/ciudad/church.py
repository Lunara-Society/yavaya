"""The cathedral of Granada, after photographs of the real one: two towers, the pediment with its four-leaved window, the paired
columns, the great red dome with white ribs behind, and the white vaults of the chapels. Its front looks at the park (west)."""
import math
from kit import rgb
YEL, WHI, RED, DAR = tuple(rgb('#d9981f')), tuple(rgb('#f0e8d6')), tuple(rgb('#8a3326')), (0.02, 0.016, 0.012, 1)

def build(P, at=(13, -4), k=1.0, kz=1.0, put=None):
    """Local metres: u goes in from the front (east), v to the left of who enters (north), w up. `put` says where a corner goes, for
    whoever wants it turned or small: its miniature is this same one (places.sanctuary)."""
    W = put or (lambda p: (at[0] + p[0] * k, at[1] + p[1] * k, p[2] * k * kz))
    plaster, trim, dome, hole, lit = P['church'], P['trim'], P['dome'], P['hole'], P['church_lit']
    def box(pile, u0, v0, w0, u1, v1, w1, col, skip=''): pile.box(u0, v0, w0, u1, v1, w1, col, W, skip)
    def frame(face, c, w, h, arch='round', pile=None, edge=0.22, out=0.06, col=WHI, sill=0.0):
        """An opening on a wall. `face`: (point, along, outward); c: its middle along the wall and its foot."""
        o, a, n = face; r = w / 2; pts = [(-r, 0), (r, 0)]; top = h - (r if arch == 'round' else r * 1.5 if arch == 'point' else 0)
        if arch == 'round': pts += [(r * math.cos(t), top + r * math.sin(t)) for t in [math.pi * i / 10 for i in range(11)]]
        elif arch == 'point': pts += [(r, top)] + [(r * (1 - s ** 1.7) , top + r * 1.5 * math.sin(s * math.pi / 2)) for s in (0.25, 0.5, 0.75, 1)] + [(-r * (1 - s ** 1.7), top + r * 1.5 * math.sin(s * math.pi / 2)) for s in (0.75, 0.5, 0.25)] + [(-r, top)]
        else: pts += [(r, h), (-r, h)]
        cx = 0; cy = h / 2
        def put(x, y, d): return W((o[0] + a[0] * (c[0] + x) + n[0] * d, o[1] + a[1] * (c[0] + x) + n[1] * d, c[1] + y))
        (pile or hole).face([put(x, y, out) for x, y in pts], [(x / w + 0.5, y / h) for x, y in pts], (1, 1, 1, 1))
        m = len(pts)
        for i in range(m):
            (x0, y0), (x1, y1) = pts[i], pts[(i + 1) % m]
            def grow(x, y): l = math.hypot(x - cx, (y - cy)) or 1; return (x + (x - cx) / l * edge * 1.25, y + (y - cy) / l * edge * 1.25)
            g0, g1 = grow(x0, y0), grow(x1, y1)
            trim.quad(put(x0, y0, out + 0.05), put(x1, y1, out + 0.05), put(g1[0], g1[1], out + 0.05), put(g0[0], g0[1], out + 0.05), col)
    def circle(face, c, r, pile=None, edge=0.3, out=0.07, leaves=0):
        o, a, n = face
        def put(x, y, d): return W((o[0] + a[0] * (c[0] + x) + n[0] * d, o[1] + a[1] * (c[0] + x) + n[1] * d, c[1] + y))
        m = 32 if leaves else 20
        def R(t): return r * (0.72 + 0.34 * abs(math.cos(leaves * t / 2))) if leaves else r
        p = [(R(t) * math.cos(t), R(t) * math.sin(t)) for t in [2 * math.pi * i / m for i in range(m)]]
        (pile or hole).face([put(x, y, out) for x, y in p], None, (1, 1, 1, 1))
        for i in range(m):
            a0, a1 = p[i], p[(i + 1) % m]; s = (r + edge) / r
            trim.quad(put(*a0, out + 0.05), put(*a1, out + 0.05), put(a1[0] * s, a1[1] * s, out + 0.05), put(a0[0] * s, a0[1] * s, out + 0.05), WHI)
    def column(u, v, w0, w1, r, col=WHI, m=10):
        for i in range(m):
            a, b = 2 * math.pi * i / m, 2 * math.pi * (i + 1) / m
            trim.quad(W((u + r * math.cos(a), v + r * math.sin(a), w0)), W((u + r * math.cos(b), v + r * math.sin(b), w0)), W((u + r * 0.86 * math.cos(b), v + r * 0.86 * math.sin(b), w1)), W((u + r * 0.86 * math.cos(a), v + r * 0.86 * math.sin(a), w1)), col)
        box(trim, u - r * 1.35, v - r * 1.35, w1 - 0.25, u + r * 1.35, v + r * 1.35, w1, col); box(trim, u - r * 1.3, v - r * 1.3, w0, u + r * 1.3, v + r * 1.3, w0 + 0.3, col)
    def turn(pile, u, v, prof, m=32, col=(1, 1, 1, 1), sides=None):
        """A shape of revolution: (radius, height) from the foot up."""
        for (r0, h0), (r1, h1) in zip(prof, prof[1:]):
            for i in range(m):
                a, b = 2 * math.pi * i / m, 2 * math.pi * (i + 1) / m
                q = [(r0, a, h0), (r0, b, h0), (r1, b, h1), (r1, a, h1)]
                if r1 < 1e-4: q = q[:3]
                pile.face([W((u + r * math.cos(t), v + r * math.sin(t), h)) for r, t, h in q], [(t / 6.283 * 8, h) for r, t, h in q], col)
    def ribs(u, v, prof, many, wide, col=WHI, off=0.08, start=0.0):
        for j in range(many):
            t = start + 2 * math.pi * j / many; ca, sa = math.cos(t), math.sin(t)
            for (r0, h0), (r1, h1) in zip(prof, prof[1:]):
                w0, w1 = wide * max(0.45, r0 / prof[0][0]) / 2, wide * max(0.45, r1 / prof[0][0]) / 2
                def e(r, h, s): return W((u + (r + off) * ca - s * sa, v + (r + off) * sa + s * ca, h + off * 0.6))
                trim.quad(e(r0, h0, -w0), e(r0, h0, w0), e(r1, h1, w1), e(r1, h1, -w1), col)
    def cross(u, v, w, s=1.0):
        box(trim, u - 0.06 * s, v - 0.06 * s, w, u + 0.06 * s, v + 0.06 * s, w + 2.0 * s, WHI); box(trim, u - 0.05 * s, v - 0.5 * s, w + 1.2 * s, u + 0.05 * s, v + 0.5 * s, w + 1.34 * s, WHI)
    def cornice(u0, v0, u1, v1, w, h=0.5, out=0.45, col=WHI):
        box(trim, u0 - out * 0.5, v0 - out * 0.5, w - h, u1 + out * 0.5, v1 + out * 0.5, w - h * 0.45, col); box(trim, u0 - out, v0 - out, w - h * 0.45, u1 + out, v1 + out, w, col)
    half = lambda R, H, n=9, z=0.0: [(R * math.cos(math.pi / 2 * i / n), z + H * math.sin(math.pi / 2 * i / n)) for i in range(n)]

    FW, BW = 18.5, 12.5          # half the front with its towers, half the nave with its aisles
    L = 64.0
    # The body
    box(plaster, 3, -BW, 0, L, BW, 10.2, YEL); cornice(3, -BW, L, BW, 10.5)
    for v0, v1, w0, w1 in ((-BW, 0, 10.5, 15.6), (0, BW, 15.6, 10.5)):
        P['church_roof'].quad(W((4, v0 - (0.5 if v0 < 0 else 0), w0)), W((L - 1, v0 - (0.5 if v0 < 0 else 0), w0)), W((L - 1, v1 + (0.5 if v1 > 0 else 0), w1)), W((4, v1 + (0.5 if v1 > 0 else 0), w1)), (1, 0.4, 0.4, 1), [(0, 0), (L, 0), (L, 13), (0, 13)])
    plaster.face([W((L - 1, -BW, 10.2)), W((L - 1, BW, 10.2)), W((L - 1, 0, 15.5))], None, YEL)
    for side in (-1, 1):
        face = ((0, side * BW), (1, 0), (0, side))
        for i in range(9):
            u = 8.5 + i * 6.2
            if 36 < u < 50: continue
            frame(face, (u, 3.2), 1.7, 5.2, 'round', lit, 0.26)
            box(trim, u + 2.75, side * BW - 0.18, 0, u + 3.45, side * BW + 0.18, 10.0, WHI)
        # The chapels: low rooms under white vaults
        for u0, u1 in ((14, 33), (52, 63)):
            a0, a1 = sorted((side * BW, side * (BW + 7.5))); box(plaster, u0, a0, 0, u1, a1, 5.6, YEL); cornice(u0, a0, u1, a1, 5.8, 0.4, 0.3)
            f2 = ((0, side * (BW + 7.5)), (1, 0), (0, side))
            for j in range(int((u1 - u0) / 4.6)): frame(f2, (u0 + 2.6 + j * 4.6, 1.5), 1.25, 3.2, 'round', lit, 0.2)
            mid, r = (a0 + a1) / 2, (a1 - a0) / 2 - 0.3; n = 10
            for s in range(n):
                t0, t1 = math.pi * s / n, math.pi * (s + 1) / n
                trim.quad(W((u0 + .3, mid + r * math.cos(t0), 5.8 + 2.5 * math.sin(t0))), W((u1 - .3, mid + r * math.cos(t0), 5.8 + 2.5 * math.sin(t0))), W((u1 - .3, mid + r * math.cos(t1), 5.8 + 2.5 * math.sin(t1))), W((u0 + .3, mid + r * math.cos(t1), 5.8 + 2.5 * math.sin(t1))), WHI)
                for uu in (u0 + .3, u1 - .3): trim.face([W((uu, mid, 5.8)), W((uu, mid + r * math.cos(t0), 5.8 + 2.5 * math.sin(t0))), W((uu, mid + r * math.cos(t1), 5.8 + 2.5 * math.sin(t1)))], None, WHI)
        # The arms of the cross
        a0, a1 = sorted((side * BW, side * (BW + 5.5))); box(plaster, 36, a0, 0, 50, a1, 11.0, YEL); cornice(36, a0, 50, a1, 11.4)
        f3 = ((0, side * (BW + 5.5)), (1, 0), (0, side)); frame(f3, (43, 2.0), 3.0, 6.6, 'round', lit, 0.35); circle(f3, (43, 12.3), 0.9)
        for u in (37.2, 48.8): box(trim, u - 0.4, side * (BW + 5.5) - 0.2, 0, u + 0.4, side * (BW + 5.5) + 0.2, 11, WHI)
        plaster.face([W((36, side * (BW + 5.5), 11.4)), W((50, side * (BW + 5.5), 11.4)), W((43, side * (BW + 5.5), 15.2))], None, YEL)
        for u0, u1, w0, w1 in ((35.5, 43, 11.4, 15.4), (43, 50.5, 15.4, 11.4)): P['church_roof'].quad(W((u0, 0, w0)), W((u1, 0, w1)), W((u1, side * (BW + 6), w1)), W((u0, side * (BW + 6), w0)), (1, 0.4, 0.4, 1), [(0, 0), (0, 8), (18, 8), (18, 0)])
    # The front
    box(plaster, 0.6, -FW + 6, 0, 4, FW - 6, 13.2, YEL); cornice(0.6, -FW + 6, 4, FW - 6, 13.6, 0.7, 0.5)
    front = ((0.6, 0), (0, 1), (-1, 0))
    for v in (-10.6, -7.9, -5.2, -2.9, 2.9, 5.2, 7.9, 10.6): box(trim, 0.25, v - 0.32, 7.3, 0.7, v + 0.32, 12.9, WHI)
    for v, w, h, p in ((-9.2, 1.5, 3.9, 'point'), (-4.05, 1.25, 3.7, 'point'), (0, 2.5, 5.0, 'point'), (4.05, 1.25, 3.7, 'point'), (9.2, 1.5, 3.9, 'point')): frame(front, (v, 7.6), w, h, p, lit, 0.24)
    for v in (-9.2, 0, 9.2): frame(front, (v, 0.4), 2.1 if v else 2.8, 5.2 if v else 5.8, 'round', lit, 0.3)
    # Its pediment
    plaster.face([W((0.6, -FW + 6.0, 13.6)), W((0.6, FW - 6.0, 13.6)), W((0.6, 0, 19.0))][::-1], None, YEL); plaster.face([W((4, -FW + 6.0, 13.6)), W((4, FW - 6.0, 13.6)), W((4, 0, 19.0))], None, YEL)
    for s in (-1, 1):
        a, b = (s * (FW - 5.7), 13.5), (0, 19.1); l = math.dist(a, b); nx, nz = -s * (b[1] - a[1]) / l * -1, abs(b[0] - a[0]) / l
        q = [(a[0], a[1]), (b[0], b[1]), (b[0], b[1] + 0.9), (a[0] + s * 0.4, a[1] + 0.9)]
        trim.face([W((-0.1, v, w)) for v, w in q], None, WHI); trim.quad(W((-0.1, q[2][0], q[2][1])), W((4.3, q[2][0], q[2][1])), W((4.3, q[3][0], q[3][1])), W((-0.1, q[3][0], q[3][1])), WHI); trim.quad(W((-0.1, *q[0])), W((0.6, *q[0])), W((0.6, *q[1])), W((-0.1, *q[1])), WHI)
    circle(front, (0, 15.7), 1.15, None, 0.3, 0.08, leaves=4); column(1.6, 0, 19.6, 21.0, 0.3); turn(trim, 1.6, 0, [(0.42, 21.0), (0.3, 21.9), (0.05, 22.8)], 8, WHI)
    # The porch
    box(trim, -5.2, -8.6, 0, 0.6, 8.6, 0.5, WHI); box(trim, -5.0, -8.4, 5.9, 0.7, 8.4, 6.6, WHI); cornice(-5.0, -8.4, 0.6, 8.4, 6.9, 0.35, 0.35)
    for v in (-7.8, -6.7, -2.6, -1.9, 1.9, 2.6, 6.7, 7.8): column(-4.4, v, 0.5, 5.9, 0.30)
    for v in (-7.8, 7.8): column(-1.6, v, 0.5, 5.9, 0.30)
    for i in range(30): v = -8.2 + i * 16.4 / 29; box(trim, -5.0, v - 0.09, 6.9, -4.82, v + 0.09, 7.7, WHI)
    box(trim, -5.1, -8.5, 7.7, -4.75, 8.5, 7.88, WHI)
    for s in (-1, 1):
        box(trim, -5.1, s * 8.4 - 0.12, 7.7, 0.6, s * 8.4 + 0.12, 7.88, WHI)
        for i in range(8): u = -4.6 + i * 0.68; box(trim, u - 0.08, s * 8.4 - 0.08, 6.9, u + 0.08, s * 8.4 + 0.08, 7.7, WHI)
    # The towers
    for s in (-1, 1):
        a0, a1 = sorted((s * (FW - 6.6), s * FW)); m = (a0 + a1) / 2; u0, u1 = -0.4, 6.2; um = (u0 + u1) / 2
        faces = [((u0, m), (0, 1), (-1, 0)), ((um, s * FW), (1, 0), (0, s)), ((u1, m), (0, 1), (1, 0)), ((um, s * (FW - 6.6)), (1, 0), (0, -s))]
        box(plaster, u0, a0, 0, u1, a1, 13.2, YEL); cornice(u0, a0, u1, a1, 6.9, 0.45, 0.3); cornice(u0, a0, u1, a1, 13.6, 0.7, 0.5)
        for f in faces[:2]: circle(f, (0, 3.9), 1.15, lit, 0.34); circle(f, (0, 11.0), 0.95, lit, 0.3)
        for f in faces[:2]:
            for d in (-1.0, 1.0): frame(f, (d, 7.5), 0.55, 2.0, 'round', hole, 0.14)
        for cu in (u0 + .35, u1 - .35):
            for cv in (a0 + .35, a1 - .35): box(trim, cu - .42, cv - .42, 0, cu + .42, cv + .42, 13.0, WHI)
        b = 0.45; box(plaster, u0 + b, a0 + b, 13.6, u1 - b, a1 - b, 20.8, YEL); cornice(u0 + b, a0 + b, u1 - b, a1 - b, 21.2, 0.6, 0.45)
        for cu in (u0 + b + .35, u1 - b - .35):
            for cv in (a0 + b + .35, a1 - b - .35): box(trim, cu - .4, cv - .4, 13.6, cu + .4, cv + .4, 20.7, WHI)
        for (o, a, n) in faces: o2 = (o[0] - n[0] * b, o[1] - n[1] * b); frame((o2, a, n), (0, 14.3), 1.75, 5.2, 'point', P['bell'], 0.26)
        box(plaster, u0 + .8, a0 + .8, 21.2, u1 - .8, a1 - .8, 22.2, YEL)
        for i in range(8):
            for (o, a, n) in faces: o2 = (o[0] - n[0] * .55, o[1] - n[1] * .55); x = -2.1 + i * 0.6; c = (o2[0] + a[0] * x, o2[1] + a[1] * x); box(trim, c[0] - .09, c[1] - .09, 21.2, c[0] + .09, c[1] + .09, 22.3, WHI)
        cornice(u0 + .75, a0 + .75, u1 - .75, a1 - .75, 22.5, 0.22, 0.12)
        pr = half(2.65, 4.5, 9, 22.4); turn(dome, um, m, pr + [(0.75, 26.75)], 24, RED); ribs(um, m, pr + [(0.75, 26.75)], 8, 0.55, WHI, 0.07, math.pi / 8)
        for (o, a, n) in faces: circle(((um + n[0] * 2.45, m + n[1] * 2.45), a, n), (0, 23.7), 0.72, None, 0.26)
        turn(trim, um, m, [(0.95, 26.7), (0.95, 27.0), (0.72, 27.0)], 12, WHI)
        for i in range(6): t = i * math.pi / 3; column(um + .55 * math.cos(t), m + .55 * math.sin(t), 27.0, 29.4, 0.13, WHI, 6)
        turn(trim, um, m, [(0.85, 29.4), (0.85, 29.7), (0.7, 29.7)], 12, WHI); turn(dome, um, m, half(0.72, 0.95, 5, 29.7) + [(0.02, 30.65)], 12, RED); cross(um, m, 30.6, 0.95)
    # The great dome, over the crossing
    u, v = 43, 0
    box(plaster, u - 6.6, -6.6, 11, u + 6.6, 6.6, 17.6, YEL); cornice(u - 6.6, -6.6, u + 6.6, 6.6, 17.9, 0.4, 0.3)
    turn(trim, u, v, [(6.35, 17.9), (6.35, 18.9), (5.9, 18.9)], 32, WHI); turn(plaster, u, v, [(5.85, 18.9), (5.85, 25.6)], 32, YEL)
    for i in range(16):
        t = 2 * math.pi * (i + 0.5) / 16; n = (math.cos(t), math.sin(t)); a = (-n[1], n[0]); frame(((u + n[0] * 5.72, v + n[1] * 5.72), a, n), (0, 20.2), 1.2, 4.1, 'round', lit, 0.2, 0.16)
        t = 2 * math.pi * i / 16; column(u + 6.0 * math.cos(t), v + 6.0 * math.sin(t), 18.9, 25.4, 0.24, WHI, 8)
    turn(trim, u, v, [(6.1, 25.3), (6.5, 25.7), (6.7, 26.2), (6.7, 26.6), (6.1, 26.6)], 32, WHI)
    pr = half(6.0, 7.2, 12, 26.6) + [(1.35, 33.6)]; turn(dome, u, v, pr, 48, RED); ribs(u, v, pr, 16, 0.62, WHI, 0.1)
    turn(trim, u, v, [(1.75, 33.5), (1.75, 33.9), (1.3, 33.9)], 20, WHI); turn(plaster, u, v, [(1.05, 33.9), (1.05, 37.2)], 16, YEL)
    for i in range(8):
        t = 2 * math.pi * (i + .5) / 8; n = (math.cos(t), math.sin(t)); frame(((u + n[0] * 1.0, v + n[1] * 1.0), (-n[1], n[0]), n), (0, 34.4), 0.42, 2.2, 'round', lit, 0.1, 0.08)
        t = 2 * math.pi * i / 8; column(u + 1.25 * math.cos(t), v + 1.25 * math.sin(t), 33.9, 37.1, 0.12, WHI, 6)
    turn(trim, u, v, [(1.35, 37.1), (1.6, 37.5), (1.6, 37.8), (1.2, 37.8)], 20, WHI); pr = half(1.35, 1.8, 7, 37.8) + [(0.05, 39.6)]; turn(dome, u, v, pr, 20, RED); ribs(u, v, pr, 8, 0.2, WHI, 0.04); cross(u, v, 39.5, 1.15)
    # The end of the church, round
    for s in range(12):
        t0, t1 = -math.pi / 2 + math.pi * s / 12, -math.pi / 2 + math.pi * (s + 1) / 12; r = 8.0
        plaster.quad(W((L + r * math.cos(t0), r * math.sin(t0), 0)), W((L + r * math.cos(t1), r * math.sin(t1), 0)), W((L + r * math.cos(t1), r * math.sin(t1), 8.6)), W((L + r * math.cos(t0), r * math.sin(t0), 8.6)), YEL)
        for j in range(5):
            b0, b1 = math.pi / 2 * j / 5, math.pi / 2 * (j + 1) / 5
            trim.quad(*[W((L + r * 1.02 * math.cos(t) * math.cos(b), r * 1.02 * math.sin(t) * math.cos(b), 8.6 + 4.0 * math.sin(b))) for t, b in ((t0, b0), (t1, b0), (t1, b1), (t0, b1))], WHI)
