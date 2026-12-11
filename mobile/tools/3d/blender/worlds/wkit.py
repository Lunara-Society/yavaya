"""
The worlds kit (AX-D085): the shared pieces every Yavaya world is modelled from in Blender,
and the exporter that writes a world for tools/3d/pack-model.mjs.

Direction: Central America tomorrow. Colonial stucco, terracotta, volcanic stone and deep
gardens, with the future built in as architecture: solar glass canopies, maglev lines, drone
docks, vertical gardens, wind and water. A luxury architect's presentation model, never a toy:
a calm palette, one accent per world, real proportions. Light comes from windows and lamps
only (parts marked lit); no particles, no neon, no floating dots (docs/aether/DESIGN_STANDARD.md).

Space: Blender metres, z up. Every world stands on a hexagon of circumradius 1.0 whose
corners point along +y and -y (`hexbase`); nothing may reach past radius 0.97. The viewer
looks from -y, a little above: fronts face -y. Keep the tallest thing under 0.95 and the
whole world under 8000 triangles (`export` prints the count and refuses more than 10000).

Moving parts are separate parts named by what they do; the app reads the name:
  body                still, lit by the room        lit       still, drawn unlit (windows, lamps)
  spin_<axis>_<rad/s> turns about its pivot          sway_<amp> rocks gently about its pivot
  orbit_<rad/s>       circles the world's centre     bob_<amp>  floats up and down
  december            shown only in December          december_lit  the same, drawn unlit
A moving part is made with `k.part(name, pivot)` and its pieces with `part=name`. Each moving
part needs its own name: add a tag after the numbers (orbit_0.3_drone, sway_0.12_flag2); the app
reads only the kind and the numbers. sway turns about the vertical through its pivot; spin turns
about the named axis (x, y or z) at the rate in radians per second; orbit circles the vertical
through the world's centre; bob moves up and down by the amplitude in metres.
"""
import json
import math
import os
import sys

import bpy  # first: it sets up Blender's own modules
import bmesh
from mathutils import Vector

# --- The palette (sRGB): calm, warm, Central American -----------------------------------
STUCCO = "#e8dcc4"        # cream lime plaster
OCHRE = "#d6a24a"         # Antigua yellow
TERRACOTTA = "#b05a3c"
ROOF = "#9e4a30"          # clay roof tiles
ROSE = "#c98a8a"
COBALT = "#3e5a8c"        # colonial blue
TURQUOISE = "#3f8a86"
JADE = "#3c8a68"
FOREST = "#2c5236"
LEAF = "#4c7a3c"
LEAF_LIGHT = "#6f9a4a"
GRASS = "#6c8a4a"
MOSS = "#55733f"
SAND = "#d9c49a"
COBBLE = "#8c8378"
PAVING = "#b8ab95"
ASPHALT = "#3a3a3e"
WATER = "#2e6f86"
WATER_DEEP = "#204e62"
WOOD = "#8a5c3c"
WOOD_DARK = "#5a3a26"
STONE = "#a39d92"
VOLCANIC = "#4a4542"
BASALT = "#2c2a29"
GLASS = "#7ea2b4"         # glass seen by day: a cool sky reflection
GLASS_DARK = "#3c5664"
STEEL = "#b8bbc0"
GRAPHITE = "#3a3c40"
GOLD = "#c9a046"
WHITE = "#f1eee6"
SOLAR = "#1e2838"         # solar glass
LIT = "#ffe2b0"           # warm window and lamp light (draw lit=True)
LIT_COOL = "#d6ecff"
TEXTILE = ["#c2304a", "#e07a2e", "#2e7fb8", "#7b3fa0", "#e8c547", "#2f9a6a"]  # woven huipil colours

TAU = math.tau


class Kit:
    """Builds one world. Pieces are recorded with their colour and part; `export` writes them."""

    def __init__(self, world_id):
        self.id = world_id
        self.items = []          # (object, part, colour, lit)
        self.pivots = {"body": (0.0, 0.0, 0.0), "lit": (0.0, 0.0, 0.0), "december": (0.0, 0.0, 0.0), "december_lit": (0.0, 0.0, 0.0)}
        bpy.ops.wm.read_factory_settings(use_empty=True)

    # --- recording ----------------------------------------------------------------------
    def part(self, name, pivot):
        """A moving part (see the module notes); its pieces turn or move about `pivot`. Two parts
        may not share a name: add a tag after the numbers, as in orbit_0.3_drone or sway_0.12_flag2."""
        if name in self.pivots and tuple(self.pivots[name]) != tuple(pivot):
            raise ValueError(f"part {name} already exists with another pivot: give this one its own tag, e.g. {name}_2")
        self.pivots[name] = tuple(pivot)
        return name

    def tag(self, stem):
        """A fresh tag for a helper's moving part, so two flags or turbines never share one."""
        self._tags = getattr(self, "_tags", 0) + 1
        return f"{stem}{self._tags}"

    def keep(self, ob, colour, part="body", lit=False):
        if lit and part in ("body", "december"):
            part = "lit" if part == "body" else "december_lit"
        if part not in self.pivots:
            raise ValueError(f"unknown part {part}: make it with k.part(name, pivot)")
        self.items.append((ob, part, colour, lit))
        return ob

    def _new(self):
        return bpy.context.object

    # --- primitives (z is the base unless said otherwise) --------------------------------
    def box(self, w, d, h, at, colour, rz=0.0, part="body", lit=False, bevel=0.0, rx=0.0, ry=0.0):
        x, y, z = at
        bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z + h / 2), rotation=(rx, ry, rz))
        ob = self._new()
        ob.scale = (w, d, h)
        if bevel > 0:
            bpy.ops.object.transform_apply(scale=True)
            m = ob.modifiers.new("b", "BEVEL")
            m.width, m.segments = bevel, 1
        return self.keep(ob, colour, part, lit)

    def cyl(self, r, h, at, colour, seg=12, r2=None, part="body", lit=False, rx=0.0, ry=0.0, rz=0.0):
        x, y, z = at
        bpy.ops.mesh.primitive_cone_add(vertices=seg, radius1=r, radius2=r if r2 is None else r2, depth=h,
                                        location=(x, y, z + h / 2), rotation=(rx, ry, rz))
        return self.keep(self._new(), colour, part, lit)

    def cone(self, r, h, at, colour, seg=10, part="body", lit=False):
        return self.cyl(r, h, at, colour, seg=seg, r2=0.0, part=part, lit=lit)

    def ball(self, r, at, colour, seg=10, rings=6, scale=(1, 1, 1), part="body", lit=False):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, radius=r, location=at)
        ob = self._new()
        ob.scale = scale
        return self.keep(ob, colour, part, lit)

    def blob(self, r, at, colour, subdiv=1, scale=(1, 1, 1), part="body"):
        """A soft low-poly mass (tree crowns, bushes, rocks)."""
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdiv, radius=r, location=at)
        ob = self._new()
        ob.scale = scale
        return self.keep(ob, colour, part)

    def torus(self, R, r, at, colour, seg=24, mseg=6, rx=0.0, part="body", lit=False):
        bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=seg, minor_segments=mseg,
                                         location=at, rotation=(rx, 0, 0))
        return self.keep(self._new(), colour, part, lit)

    def poly(self, points, h, z, colour, part="body", lit=False):
        """A flat prism from a 2D outline (counter-clockwise), from z to z + h."""
        bm = bmesh.new()
        verts = [bm.verts.new((x, y, z)) for x, y in points]
        face = bm.faces.new(verts)
        ext = bmesh.ops.extrude_face_region(bm, geom=[face])
        moved = [e for e in ext["geom"] if isinstance(e, bmesh.types.BMVert)]
        bmesh.ops.translate(bm, verts=moved, vec=(0, 0, h))
        mesh = bpy.data.meshes.new("poly")
        bm.to_mesh(mesh)
        bm.free()
        ob = bpy.data.objects.new("poly", mesh)
        bpy.context.collection.objects.link(ob)
        return self.keep(ob, colour, part, lit)

    # --- ground -------------------------------------------------------------------------
    def hexbase(self, colour, h=0.05, r=0.97, rim=None):
        """The world's ground, fitted to the pedestal: corners on +y and -y. Returns its top."""
        # Blender's six-sided cylinder already has its corners on +y and -y, as the app's pedestal does.
        bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=r, depth=h, location=(0, 0, h / 2))
        self.keep(self._new(), colour)
        if rim:
            bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=r + 0.004, depth=h * 0.6, location=(0, 0, h * 0.3))
            self.keep(self._new(), rim)
        return h

    def hexpoints(self, r):
        return [(r * math.cos(math.pi / 2 + k * TAU / 6), r * math.sin(math.pi / 2 + k * TAU / 6)) for k in range(6)]

    def disc(self, r, z, colour, seg=32, h=0.004, at=(0, 0)):
        return self.cyl(r, h, (at[0], at[1], z), colour, seg=seg)

    # --- nature -------------------------------------------------------------------------
    def palm(self, at, h=0.35, colour=LEAF, lean=0.15, part="body"):
        x, y, z = at
        steps = 5
        pts = [(x + lean * h * (i / steps) ** 2, y, z + h * i / steps) for i in range(steps + 1)]
        for (ax, ay, az), (bx, by, bz) in zip(pts, pts[1:]):
            mid = ((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2)
            ln = math.dist((ax, ay, az), (bx, by, bz))
            tilt = math.atan2(bx - ax, bz - az)
            bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=0.012, radius2=0.01, depth=ln, location=mid, rotation=(0, tilt, 0))
            self.keep(self._new(), WOOD, part)
        tx, ty, tz = pts[-1]
        for k in range(7):
            a = k * TAU / 7
            bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=0.03, radius2=0.0, depth=h * 0.55,
                                            location=(tx + math.cos(a) * h * 0.22, ty + math.sin(a) * h * 0.22, tz - h * 0.04),
                                            rotation=(0, math.radians(100), a))
            ob = self._new()
            ob.scale = (1, 0.35, 1)
            self.keep(ob, colour, part)

    def tree(self, at, h=0.22, colour=LEAF, part="body"):
        x, y, z = at
        self.cyl(0.012, h * 0.45, (x, y, z), WOOD_DARK, seg=6, part=part)
        self.blob(h * 0.32, (x, y, z + h * 0.62), colour, scale=(1, 1, 0.85), part=part)
        self.blob(h * 0.22, (x + h * 0.15, y - h * 0.05, z + h * 0.52), colour, scale=(1, 1, 0.85), part=part)

    def cypress(self, at, h=0.28, colour=FOREST, part="body"):
        x, y, z = at
        self.cyl(0.008, h * 0.12, (x, y, z), WOOD_DARK, seg=5, part=part)
        self.cyl(h * 0.13, h * 0.9, (x, y, z + h * 0.1), colour, seg=8, r2=0.004, part=part)

    def ceiba(self, at, h=0.5, colour=MOSS, part="body"):
        """The ceiba, Central America's great tree: a tall trunk and a wide flat crown."""
        x, y, z = at
        self.cyl(0.03, h * 0.75, (x, y, z), STONE, seg=8, r2=0.018, part=part)
        for k in range(4):  # buttress roots
            a = k * TAU / 4 + 0.4
            self.box(0.05, 0.008, 0.05, (x + math.cos(a) * 0.022, y + math.sin(a) * 0.022, z), STONE, rz=a, part=part, ry=0.35)
        for k in range(3):  # the great horizontal limbs
            a = k * TAU / 3 + 0.3
            self.box(h * 0.36, 0.014, 0.014, (x + math.cos(a) * h * 0.14, y + math.sin(a) * h * 0.14, z + h * 0.7), STONE, rz=a, ry=-0.25, part=part)
        tones = (colour, LEAF, colour, MOSS, LEAF)
        for k, (dx, dy, dz, s) in enumerate([(0, 0, 0.86, 1.0), (0.28, 0.06, 0.8, 0.62), (-0.26, -0.08, 0.79, 0.66),
                                             (0.05, -0.27, 0.8, 0.58), (-0.06, 0.26, 0.82, 0.6)]):
            self.blob(h * 0.26 * s, (x + dx * h, y + dy * h, z + h * dz), tones[k], subdiv=2, scale=(1.35, 1.35, 0.42), part=part)

    def xmas_tree(self, at, h=0.24):
        """December only: a fir with red and gold ornaments and a gold star (no lights)."""
        x, y, z = at
        self.cyl(0.01, h * 0.12, (x, y, z), WOOD_DARK, seg=6, part="december")
        for i, (r, zz) in enumerate(((0.09, 0.1), (0.07, 0.38), (0.05, 0.62))):
            self.cone(r * h / 0.24, h * 0.42, (x, y, z + h * zz), FOREST, seg=10, part="december")
        for i in range(8):
            a = i * TAU / 8 + 0.4
            rr = (0.06 - (i % 3) * 0.012) * h / 0.24
            self.box(0.013, 0.013, 0.013, (x + math.cos(a) * rr, y + math.sin(a) * rr, z + h * (0.25 + (i % 3) * 0.22)), "#c0303a" if i % 2 else GOLD, rz=a, part="december")
        self.ball(0.014, (x, y, z + h * 1.02), GOLD, seg=6, rings=4, part="december")

    def bush(self, at, r=0.04, colour=LEAF_LIGHT, part="body"):
        self.blob(r, (at[0], at[1], at[2] + r * 0.6), colour, scale=(1, 1, 0.7), part=part)

    def volcano(self, at, r=0.45, h=0.55, colour=VOLCANIC, snow=None, crater=0.08, part="body"):
        x, y, z = at
        self.cyl(r, h, (x, y, z), colour, seg=18, r2=crater, part=part)
        self.cyl(crater * 0.9, 0.02, (x, y, z + h - 0.012), BASALT, seg=12, r2=crater * 0.6, part=part)
        if snow:
            self.cyl(crater * 2.0, h * 0.12, (x, y, z + h * 0.88), snow, seg=18, r2=crater * 1.02, part=part)

    def water(self, points, z, colour=WATER, h=0.006):
        return self.poly(points, h, z, colour)

    # --- people and things ----------------------------------------------------------------
    def person(self, at, colour, rz=0.0, h=0.07, part="body", skin="#a8774f"):
        x, y, z = at
        self.cyl(h * 0.17, h * 0.62, (x, y, z), colour, seg=6, r2=h * 0.13, part=part)
        self.ball(h * 0.13, (x, y, z + h * 0.78), skin, seg=6, rings=4, part=part)

    def lamp(self, at, h=0.12, part="body"):
        x, y, z = at
        self.cyl(0.005, h, (x, y, z), GRAPHITE, seg=5, part=part)
        self.ball(0.014, (x, y, z + h + 0.008), LIT, seg=6, rings=4, part=part, lit=True)

    def bench(self, at, rz=0.0):
        self.box(0.08, 0.025, 0.012, (at[0], at[1], at[2] + 0.02), WOOD, rz=rz)
        self.box(0.08, 0.004, 0.025, (at[0], at[1] + 0.012, at[2] + 0.03), WOOD, rz=rz)

    def car(self, at, rz=0.0, colour=COBALT, part="body"):
        x, y, z = at
        self.box(0.1, 0.05, 0.025, (x, y, z + 0.008), colour, rz=rz, part=part, bevel=0.006)
        self.box(0.055, 0.044, 0.02, (x - 0.008, y, z + 0.033), GLASS_DARK, rz=rz, part=part, bevel=0.005)
        for dx in (-0.032, 0.032):
            for dy in (-0.026, 0.026):
                c, s = math.cos(rz), math.sin(rz)
                self.cyl(0.011, 0.008, (x + dx * c - dy * s, y + dx * s + dy * c - 0.004, z + 0.011), BASALT, seg=8, rx=math.pi / 2, rz=rz, part=part)

    def bus(self, at, rz=0.0, colours=("#e0402e", "#e8c547", "#2e7fb8"), part="body"):
        """A Central American chicken bus: a school bus reborn in bright stripes, with a roof rack."""
        x, y, z = at
        a, b, c = colours
        self.box(0.24, 0.07, 0.05, (x, y, z + 0.012), a, rz=rz, part=part, bevel=0.006)
        self.box(0.24, 0.072, 0.012, (x, y, z + 0.035), b, rz=rz, part=part)
        self.box(0.2, 0.073, 0.02, (x - 0.01, y, z + 0.047), GLASS_DARK, rz=rz, part=part)
        self.box(0.18, 0.06, 0.008, (x - 0.01, y, z + 0.072), c, rz=rz, part=part)

    def boat(self, at, rz=0.0, colour=TURQUOISE, part="body"):
        x, y, z = at
        self.box(0.12, 0.04, 0.02, (x, y, z), colour, rz=rz, part=part, bevel=0.008)
        self.box(0.04, 0.03, 0.025, (x - 0.02, y, z + 0.02), WHITE, rz=rz, part=part)

    # --- architecture ---------------------------------------------------------------------
    def house(self, at, w=0.14, d=0.12, h=0.09, wall=STUCCO, roof=ROOF, rz=0.0, door=WOOD_DARK, lit_windows=True):
        """A colonial house: lime walls, a clay roof, a dark door and two windows that light at night."""
        x, y, z = at
        self.box(w, d, h, (x, y, z), wall, rz=rz)
        self.roof(w * 1.12, d * 1.15, h * 0.45, (x, y, z + h), roof, rz=rz)
        c, s = math.cos(rz), math.sin(rz)
        fy = -d / 2 - 0.002

        def front(dx, zz, ww, hh, col, lit=False):
            self.box(ww, 0.006, hh, (x + dx * c - fy * s, y + dx * s + fy * c, zz), col, rz=rz, lit=lit)

        front(0.0, z, w * 0.18, h * 0.6, door)
        if lit_windows:
            front(-w * 0.3, z + h * 0.4, w * 0.15, h * 0.28, LIT, lit=True)
            front(w * 0.3, z + h * 0.4, w * 0.15, h * 0.28, LIT, lit=True)

    def roof(self, w, d, h, at, colour=ROOF, rz=0.0):
        """A gable of clay tiles: a triangular prism along x."""
        x, y, z = at
        bm = bmesh.new()
        hw, hd = w / 2, d / 2
        pts = [(-hw, -hd, 0), (hw, -hd, 0), (hw, hd, 0), (-hw, hd, 0), (-hw, 0, h), (hw, 0, h)]
        v = [bm.verts.new(p) for p in pts]
        for f in ((0, 1, 5, 4), (3, 4, 5, 2), (0, 4, 3), (1, 2, 5), (0, 3, 2, 1)):
            bm.faces.new([v[i] for i in f])
        mesh = bpy.data.meshes.new("roof")
        bm.to_mesh(mesh)
        bm.free()
        ob = bpy.data.objects.new("roof", mesh)
        ob.location = (x, y, z)
        ob.rotation_euler = (0, 0, rz)
        bpy.context.collection.objects.link(ob)
        return self.keep(ob, colour)

    def arcade(self, at, w=0.4, h=0.12, n=4, colour=OCHRE, depth=0.05, rz=0.0, trim=WHITE):
        """A colonial arcade: piers, round arches and a cornice, as in Antigua, Granada or León."""
        x, y, z = at
        c, s = math.cos(rz), math.sin(rz)
        bay = w / n
        pier = bay * 0.22
        for i in range(n + 1):
            dx = -w / 2 + i * bay
            self.box(pier, depth, h * 0.62, (x + dx * c, y + dx * s, z), colour, rz=rz)
        for i in range(n):
            dx = -w / 2 + (i + 0.5) * bay
            r = (bay - pier) / 2
            bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=pier * 0.32, major_segments=10, minor_segments=3,
                                             location=(x + dx * c, y + dx * s, z + h * 0.62), rotation=(math.pi / 2, 0, rz))
            ob = self._new()
            ob.scale = (1, 1, 1.6)
            self.keep(ob, colour)
        self.box(w + pier, depth, h * 0.3, (x, y, z + h * 0.7), colour, rz=rz)
        self.box(w + pier * 1.6, depth * 1.2, h * 0.06, (x, y, z + h), trim, rz=rz)

    def tower(self, at, w=0.14, d=0.12, h=0.6, glass=GLASS, fins=STEEL, rz=0.0, floors=8, crown=None):
        """A glass tower with steel fins and floors that light at night."""
        x, y, z = at
        self.box(w, d, h, (x, y, z), glass, rz=rz)
        c, s = math.cos(rz), math.sin(rz)
        for i in range(5):
            dx = -w / 2 + i * w / 4
            for side in (-1, 1):
                fy = side * (d / 2 + 0.003)
                self.box(0.006, 0.006, h, (x + dx * c - fy * s, y + dx * s + fy * c, z), fins, rz=rz)
        for f in range(1, floors):
            if f % 2:
                self.box(w * 1.004, d * 1.004, h * 0.012, (x, y, z + h * f / floors), LIT, rz=rz, lit=True)
        self.box(w * 1.06, d * 1.06, 0.012, (x, y, z + h), crown or fins, rz=rz)

    def canopy(self, at, w=0.5, d=0.3, h=0.18, slats=7, colour=SOLAR, frame=STEEL, rz=0.0, tilt=0.18):
        """A solar canopy: slender columns and a field of tilted solar glass slats."""
        x, y, z = at
        c, s = math.cos(rz), math.sin(rz)
        for cx in (-w / 2 + 0.02, w / 2 - 0.02):
            for cy in (-d / 2 + 0.02, d / 2 - 0.02):
                self.cyl(0.006, h, (x + cx * c - cy * s, y + cx * s + cy * c, z), frame, seg=6)
        for i in range(slats):
            dy = -d / 2 + (i + 0.5) * d / slats
            self.box(w, d / slats * 0.9, 0.004, (x - dy * s, y + dy * c, z + h), colour, rz=rz, rx=tilt)

    def dome(self, at, r=0.12, colour=WHITE, part="body"):
        self.ball(r, at, colour, seg=16, rings=8, scale=(1, 1, 1), part=part)

    def drone(self, at, part="body"):
        """A delivery drone: a pod and four rotors."""
        x, y, z = at
        self.box(0.04, 0.03, 0.014, (x, y, z), GRAPHITE, part=part, bevel=0.004)
        for dx, dy in ((0.03, 0.03), (-0.03, 0.03), (0.03, -0.03), (-0.03, -0.03)):
            self.box(0.03, 0.004, 0.003, ((x + x + dx) / 2, (y + y + dy) / 2, z + 0.01), STEEL, rz=math.atan2(dy, dx), part=part)
            self.cyl(0.016, 0.002, (x + dx, y + dy, z + 0.013), STEEL, seg=6, part=part)

    def turbine(self, at, h=0.5, colour=WHITE):
        """A wind turbine; its blades are a spin part about the hub."""
        x, y, z = at
        self.cyl(0.012, h, (x, y, z), colour, seg=8, r2=0.006)
        self.box(0.04, 0.018, 0.018, (x, y + 0.006, z + h - 0.009), colour)
        name = self.part(f"spin_y_{-1.1}_{self.tag('turbine')}", (x, y - 0.012, z + h))
        for k in range(3):
            a = k * TAU / 3
            bpy.ops.mesh.primitive_cube_add(size=1, location=(x + math.cos(a) * h * 0.22, y - 0.012, z + h + math.sin(a) * h * 0.22),
                                            rotation=(0, -a, 0))
            ob = self._new()
            ob.scale = (h * 0.44, 0.004, 0.014)
            self.keep(ob, colour, name)

    def rail(self, radius, z, colour=STEEL, pylons=8, pylon_colour=STONE):
        """A maglev guideway: a ring on slender pylons; a pod rides it as an orbit part."""
        self.torus(radius, 0.008, (0, 0, z), colour, seg=48, mseg=4)
        for k in range(pylons):
            a = k * TAU / pylons
            self.cyl(0.007, z, (math.cos(a) * radius, math.sin(a) * radius, 0.05), pylon_colour, seg=6)

    def flag(self, at, colours, h=0.16, part=None):
        """A flag on a pole: horizontal bands (Central American flags are banded)."""
        x, y, z = at
        self.cyl(0.003, h, (x, y, z), STEEL, seg=5)
        name = part or self.part(f"sway_{0.12}_{self.tag('flag')}", (x, y, z + h))
        band = 0.04 / len(colours)
        for i, col in enumerate(colours):
            self.box(0.06, 0.002, band, (x + 0.03, y, z + h - 0.04 + i * band), col, part=name)

    # --- tomorrow's Central America --------------------------------------------------------
    def sail(self, corners, colour=WHITE, n=4, thick=0.004, part="body", lit=False):
        """A tensile membrane between four corners (a hyperbolic paraboloid): give two opposite
        corners high and two low and it twists like a sail. Corners go round in order."""
        a, b, c, d = [Vector(p) for p in corners]
        bm = bmesh.new()
        grid = [[bm.verts.new(a.lerp(b, i / n).lerp(d.lerp(c, i / n), j / n)) for j in range(n + 1)] for i in range(n + 1)]
        for i in range(n):
            for j in range(n):
                bm.faces.new((grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]))
        mesh = bpy.data.meshes.new("sail")
        bm.to_mesh(mesh)
        bm.free()
        ob = bpy.data.objects.new("sail", mesh)
        bpy.context.collection.objects.link(ob)
        m = ob.modifiers.new("s", "SOLIDIFY")
        m.thickness, m.offset = thick, 0.0
        return self.keep(ob, colour, part, lit)

    def ribbon(self, points, width, z, colour, h=0.003, part="body"):
        """A path, road or channel along a polyline of (x, y) points, with rounded joints."""
        for (ax, ay), (bx, by) in zip(points, points[1:]):
            ln = math.hypot(bx - ax, by - ay)
            self.box(ln, width, h, ((ax + bx) / 2, (ay + by) / 2, z), colour, rz=math.atan2(by - ay, bx - ax), part=part)
        for px, py in points[1:-1]:
            self.cyl(width / 2, h, (px, py, z), colour, seg=10, part=part)

    def pyramid(self, at, w=0.4, levels=5, h=0.36, colour=STONE, stair=None, temple=STUCCO, comb=True, rz=0.0):
        """A Maya temple-pyramid, Tikal-style: stepped terraces, a stair up the front (-y), a
        temple on top with a dark doorway and a roof comb. Returns the height of the top."""
        x, y, z = at
        c, s = math.cos(rz), math.sin(rz)
        step = h * 0.72 / levels
        for i in range(levels):
            ww = w * (1 - 0.62 * i / levels)
            self.box(ww, ww, step, (x, y, z + i * step), colour, rz=rz)
            self.box(ww * 1.01, ww * 1.01, step * 0.12, (x, y, z + i * step + step * 0.88), STONE if colour != STONE else COBBLE, rz=rz)
        top = z + levels * step
        sw = w * 0.2
        run_ = (w - w * (1 - 0.62 * (levels - 1) / levels)) / 2
        ln = math.hypot(run_, levels * step)
        tilt = math.atan2(run_, levels * step)
        cy = -(w / 2 - run_ / 2) - 0.004
        self.box(sw, 0.012, ln, (x - cy * s, y + cy * c, z), stair or colour, rz=rz, rx=-tilt)
        if temple:
            tw = w * (1 - 0.62 * (levels - 1) / levels) * 0.78
            self.box(tw, tw * 0.7, h * 0.16, (x, y, top), temple, rz=rz)
            dy = -tw * 0.35 - 0.002
            self.box(tw * 0.26, 0.006, h * 0.1, (x - dy * s, y + dy * c, top), BASALT, rz=rz)
            top += h * 0.16
            if comb:
                self.box(tw * 0.7, tw * 0.16, h * 0.12, (x + tw * 0.12 * s, y - tw * 0.12 * c, top), temple, rz=rz)
                top += h * 0.12
        return top

    def stela(self, at, h=0.1, colour=STONE, rz=0.0):
        """A carved Maya stela (Copán, Quiriguá): a tall slab with a darker carved face and an altar."""
        x, y, z = at
        self.box(0.03, 0.016, h, (x, y, z), colour, rz=rz, bevel=0.003)
        self.box(0.022, 0.004, h * 0.7, (x - 0.009 * math.sin(rz), y - 0.009 * math.cos(rz), z + h * 0.15), VOLCANIC, rz=rz)
        self.cyl(0.02, 0.012, (x - 0.035 * math.sin(rz), y - 0.035 * math.cos(rz), z), colour, seg=8)

    def green_tower(self, at, w=0.16, d=0.14, h=0.6, floors=10, wall=WHITE, green=LEAF, rz=0.0):
        """A tower of tomorrow: white floor slabs that overhang, gardens spilling from every
        terrace, warm glass between them, and a solar crown."""
        x, y, z = at
        fh = h / floors
        self.box(w * 0.86, d * 0.86, h, (x, y, z), GLASS_DARK, rz=rz)
        for f in range(floors):
            zz = z + f * fh
            self.box(w, d, fh * 0.14, (x, y, zz + fh * 0.86), wall, rz=rz)
            if f % 3 != 1:
                self.box(w * 0.98, d * 0.98, fh * 0.18, (x, y, zz + fh * 0.68), green if f % 2 else LEAF_LIGHT, rz=rz)
            if f % 2:
                self.box(w * 0.87, d * 0.87, fh * 0.3, (x, y, zz + fh * 0.25), LIT, rz=rz, lit=True)
        self.box(w * 0.9, d * 0.9, 0.008, (x, y, z + h), SOLAR, rz=rz, rx=0.1)

    def pod(self, at, rz=0.0, colour=WHITE, part="body"):
        """A maglev pod: a white capsule with a dark glass band and warm cabin light."""
        x, y, z = at
        self.ball(0.03, (x, y, z + 0.022), colour, seg=12, rings=6, scale=(2.2, 0.8, 0.75), part=part)
        self.box(0.1, 0.05, 0.012, (x, y, z + 0.024), SOLAR, rz=rz, part=part)
        self.box(0.08, 0.051, 0.004, (x, y, z + 0.03), LIT, rz=rz, part=part, lit=True)

    def quetzal(self, at, rz=0.0, part="body"):
        """The resplendent quetzal: emerald back, red breast, and the long tail streamers."""
        x, y, z = at
        self.ball(0.012, (x, y, z), JADE, seg=8, rings=5, scale=(1.4, 1, 1), part=part)
        self.ball(0.008, (x + 0.004 * math.cos(rz), y + 0.004 * math.sin(rz), z - 0.005), "#c0303a", seg=6, rings=4, part=part)
        self.box(0.07, 0.006, 0.002, (x - 0.045 * math.cos(rz), y - 0.045 * math.sin(rz), z), JADE, rz=rz, part=part, ry=0.12)

    def rock(self, at, r=0.05, colour=VOLCANIC, squash=0.6):
        self.blob(r, at, colour, scale=(1.2, 1, squash))

    def solar_roof(self, at, w, d, rz=0.0, tilt=0.25):
        """Solar panels laid in rows on a flat roof or the ground."""
        x, y, z = at
        rows = max(1, int(d / 0.05))
        c, s = math.cos(rz), math.sin(rz)
        for i in range(rows):
            dy = -d / 2 + (i + 0.5) * d / rows
            self.box(w, d / rows * 0.75, 0.004, (x - dy * s, y + dy * c, z + 0.006), SOLAR, rz=rz, rx=tilt)

    def fence(self, points, z, h=0.025, colour=WOOD):
        """A low rail fence along a polyline."""
        for (ax, ay), (bx, by) in zip(points, points[1:]):
            ln = math.hypot(bx - ax, by - ay)
            rz = math.atan2(by - ay, bx - ax)
            for f in (0.45, 0.9):
                self.box(ln, 0.004, 0.004, ((ax + bx) / 2, (ay + by) / 2, z + h * f), colour, rz=rz)
            n = max(1, int(ln / 0.06))
            for i in range(n + 1):
                self.cyl(0.003, h, (ax + (bx - ax) * i / n, ay + (by - ay) * i / n, z), colour, seg=4)

    # --- export ---------------------------------------------------------------------------
    def export(self, out_dir, render=True):
        os.makedirs(out_dir, exist_ok=True)
        bpy.context.view_layer.update()
        deps = bpy.context.evaluated_depsgraph_get()
        parts = {}
        reach = 0.0
        top = 0.0
        for ob, part, colour, lit in self.items:
            ev = ob.evaluated_get(deps)
            mesh = ev.to_mesh()
            bm = bmesh.new()
            bm.from_mesh(mesh)
            bmesh.ops.triangulate(bm, faces=bm.faces[:])
            mw = ob.matrix_world
            pivot = Vector(self.pivots[part])
            entry = parts.setdefault(part, {"pivot": list(pivot), "lit": lit, "tris": []})
            for f in bm.faces:
                world = [mw @ v.co for v in f.verts]
                reach = max(reach, *(math.hypot(p.x, p.y) for p in world))
                if part not in ("december", "december_lit") and not part.startswith("orbit"):
                    top = max(top, *(p.z for p in world))
                top = max(top, *(p.z for p in world))
                entry["tris"].append({"c": colour, "v": [tuple(p - pivot) for p in world]})
            bm.free()
            ev.to_mesh_clear()
        total = sum(len(p["tris"]) for p in parts.values())
        everyday = sum(len(p["tris"]) for n, p in parts.items() if not n.startswith("december"))
        print(f"[{self.id}] triangles {total}, reach {reach:.3f}, top {top:.3f}, parts {list(parts)}")
        if total > 10000:
            raise SystemExit(f"[{self.id}] {total} triangles: the budget is 8000 (10000 at most)")
        if reach > 1.02:
            print(f"[{self.id}] WARNING: something reaches {reach:.3f}, past the pedestal (keep within 0.97 except orbiting parts)")
        with open(os.path.join(out_dir, f"{self.id}.json"), "w") as f:
            json.dump({"units": "metres", "forward": "+X", "up": "+Z", "parts": parts}, f)
        if everyday > 8000:
            print(f"[{self.id}] WARNING: {everyday} triangles outside December, over the 8000 budget")
        if top > 0.95:
            print(f"[{self.id}] WARNING: top {top:.3f} is over 0.95")
        if render:
            self.preview(os.path.join(out_dir, f"{self.id}.png"))

    def _paint(self, december=True):
        """Give every piece a Cycles material from its colour; lit pieces glow softly. Without
        December, the December pieces are hidden."""
        mats = {}

        def material(colour, lit):
            key = (colour, lit)
            if key not in mats:
                m = bpy.data.materials.new(colour)
                m.use_nodes = True
                bsdf = m.node_tree.nodes.get("Principled BSDF")
                rgb = [int(colour[i:i + 2], 16) / 255 for i in (1, 3, 5)]
                lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]
                bsdf.inputs["Base Color"].default_value = (*lin, 1)
                bsdf.inputs["Roughness"].default_value = 0.2 if colour in (GLASS, GLASS_DARK, SOLAR, WATER, WATER_DEEP) else 0.65
                bsdf.inputs["Metallic"].default_value = 1.0 if colour in (STEEL, GOLD) else 0.0
                if lit:
                    bsdf.inputs["Emission Color"].default_value = (*lin, 1)
                    bsdf.inputs["Emission Strength"].default_value = 2.0
                mats[key] = m
            return mats[key]

        for ob, part, colour, lit in self.items:
            if ob.type == "MESH":
                ob.data.materials.clear()
                ob.data.materials.append(material(colour, lit))
                ob.hide_render = not december and part.startswith("december")

    def hero(self, out_dir, samples=None):
        """The district page's picture of this world (AX-D085): a three-quarter look at the world
        on its black stone pedestal with the gold trim, as on the home, in warm evening light,
        with a shallow depth of field like a photographed architect's model. Writes
        <id>-hero.png (1080 x 1440, the page's hero) and <id>-portal.png (384 x 384, the classic home)."""
        self._paint(december=False)
        bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=1.04, depth=0.42, location=(0, 0, -0.21))
        ped = bpy.context.object
        stone = bpy.data.materials.new("obsidian")
        stone.use_nodes = True
        bs = stone.node_tree.nodes["Principled BSDF"]
        bs.inputs["Base Color"].default_value = (0.006, 0.006, 0.007, 1)
        bs.inputs["Roughness"].default_value = 0.16
        bs.inputs["Metallic"].default_value = 0.25
        ped.data.materials.append(stone)
        bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=1.045, depth=0.022, location=(0, 0, -0.012))
        trim = bpy.context.object
        gold = bpy.data.materials.new("trim")
        gold.use_nodes = True
        bg = gold.node_tree.nodes["Principled BSDF"]
        rgb = [int(GOLD[i:i + 2], 16) / 255 for i in (1, 3, 5)]
        bg.inputs["Base Color"].default_value = (*[((c + 0.055) / 1.055) ** 2.4 if c > 0.04045 else c / 12.92 for c in rgb], 1)
        bg.inputs["Metallic"].default_value = 0.8
        bg.inputs["Roughness"].default_value = 0.3
        trim.data.materials.append(gold)
        bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 0, -0.42))
        floor = bpy.context.object
        fm = bpy.data.materials.new("floor")
        fm.use_nodes = True
        fm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.008, 0.007, 0.006, 1)
        fm.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.35
        floor.data.materials.append(fm)
        world = bpy.data.worlds.new("w")
        world.use_nodes = True
        world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.010, 0.008, 0.006, 1)
        bpy.context.scene.world = world
        # Evening light: a warm low key from the front left, a cool sky fill, a gold rim from behind.
        for name, energy, loc, col, size in (("key", 420, (-2.2, -2.4, 2.2), (1.0, 0.82, 0.62), 1.6),
                                             ("fill", 110, (2.6, -1.2, 2.6), (0.72, 0.8, 1.0), 3.0),
                                             ("rim", 260, (0.6, 3.0, 1.6), (1.0, 0.78, 0.5), 2.0),
                                             ("top", 80, (0, 0, 3.2), (1.0, 0.95, 0.9), 3.0)):
            light = bpy.data.lights.new(name, "AREA")
            light.energy, light.size, light.color = energy, size, col
            lo = bpy.data.objects.new(name, light)
            lo.location = loc
            lo.rotation_euler = (Vector((0, 0, 0.2)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
            bpy.context.collection.objects.link(lo)
        cam = bpy.data.cameras.new("cam")
        co = bpy.data.objects.new("cam", cam)
        bpy.context.collection.objects.link(co)
        sc = bpy.context.scene
        sc.camera = co
        sc.render.engine = "CYCLES"
        sc.cycles.device = "CPU"
        sc.cycles.samples = samples or int(os.environ.get("HERO_SAMPLES", "96"))
        sc.cycles.use_denoising = True
        sc.view_settings.view_transform = "AgX"
        sc.view_settings.look = "AgX - Medium High Contrast"
        cam.dof.use_dof = True
        cam.dof.aperture_fstop = 2.0
        for (w, h), loc, aim, lens, name in (((1080, 1440), (1.25, -2.55, 1.55), (0.02, 0.08, 0.2), 50, "hero"),
                                             ((384, 384), (0.0, -2.4, 1.38), (0.0, 0.04, 0.17), 50, "portal")):
            sc.render.resolution_x, sc.render.resolution_y = w, h
            co.location = loc
            co.rotation_euler = (Vector(aim) - co.location).to_track_quat("-Z", "Y").to_euler()
            cam.lens = lens
            cam.dof.focus_distance = (Vector(aim) - co.location).length
            sc.render.filepath = os.path.join(out_dir, f"{self.id}-{name}.png")
            bpy.ops.render.render(write_still=True)

    def preview(self, path, size=720, samples=24):
        """Two Cycles previews on a black stone pedestal: <id>.png from the front (-y) and a
        little above, as the home shows it; <id>-close.png from three-quarters, as the close look does."""
        self._paint()

        bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=1.04, depth=0.35, location=(0, 0, -0.175))
        ped = bpy.context.object
        pm = bpy.data.materials.new("pedestal")
        pm.use_nodes = True
        pm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.004, 0.004, 0.005, 1)
        pm.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.16
        ped.data.materials.append(pm)
        world = bpy.data.worlds.new("w")
        world.use_nodes = True
        world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.012, 0.01, 0.008, 1)
        bpy.context.scene.world = world
        for name, energy, loc, rot, col in (("key", 320, (-1.6, -2.2, 3.0), (0.6, 0, -0.6), (1.0, 0.88, 0.72)),
                                            ("fill", 90, (2.4, -1.0, 2.0), (0.9, 0, 1.2), (0.75, 0.82, 1.0)),
                                            ("back", 140, (0.0, 2.6, 2.4), (-0.8, 0, 3.14), (1.0, 0.9, 0.8))):
            light = bpy.data.lights.new(name, "AREA")
            light.energy, light.size, light.color = energy, 2.0, col
            lo = bpy.data.objects.new(name, light)
            lo.location, lo.rotation_euler = loc, rot
            bpy.context.collection.objects.link(lo)
        cam = bpy.data.cameras.new("cam")
        cam.lens = 50
        co = bpy.data.objects.new("cam", cam)
        bpy.context.collection.objects.link(co)
        sc = bpy.context.scene
        sc.camera = co
        sc.render.engine = "CYCLES"
        sc.cycles.device = "CPU"
        sc.cycles.samples = samples
        sc.render.resolution_x = sc.render.resolution_y = size
        sc.view_settings.view_transform = "AgX"
        for loc, aim, lens, out in (((0, -3.0, 1.75), (0, 0, 0.2), 50, path),
                                    ((1.5, -1.9, 1.75), (0.05, 0.05, 0.12), 42, path.replace(".png", "-close.png"))):
            co.location = loc
            co.rotation_euler = (Vector(aim) - co.location).to_track_quat("-Z", "Y").to_euler()
            cam.lens = lens
            sc.render.filepath = out
            bpy.ops.render.render(write_still=True)


def run(build, world_id):
    """Run a world script: python <world>.py -- <out folder> [--no-render | --hero]."""
    out = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "."
    k = Kit(world_id)
    build(k)
    if "--hero" in sys.argv:
        os.makedirs(out, exist_ok=True)
        k.hero(out)
        return
    k.export(out, render="--no-render" not in sys.argv)
