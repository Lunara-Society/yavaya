"""Where the stalls of the market are (market.py): only numbers, for whoever has to know it without Blender. In metres; the street goes away
along -z, and the stalls are counted left, right, left…"""
import math

ASIDE, FIRST, APART, TURN = 2.35, -4.2, 3.3, 34.0
WALL = 4.5
# How high the counters are.
COUNTER = 0.90


def stand(i):
    """Where the stall number `i` is: left, right, left… and how it is turned towards who comes."""
    side = -1 if i % 2 == 0 else 1
    return side * ASIDE, FIRST - (i // 2) * APART, -side * TURN


def on(i, x, z):
    """A place on a stall, in the street's own measures."""
    sx, sz, turn = stand(i)
    a = math.radians(turn)
    return sx + x * math.cos(a) + z * math.sin(a), sz - x * math.sin(a) + z * math.cos(a)
