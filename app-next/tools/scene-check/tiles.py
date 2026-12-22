#!/usr/bin/env python3
"""Cuts the pictures of aid-tiles.mjs to the people in them and saves them small, with nothing behind.
   python3 -I tools/scene-check/tiles.py <folder with the .png> assets/auxilios"""
import glob
import os
import sys

from PIL import Image

WIDE, HIGH = 460, 300
# Fainter than this it is the floor's light, not somebody.
SOLID = 150
ROOM = 1.12

source, target = sys.argv[1:3]
for path in sorted(glob.glob(f"{source}/*.png")):
    picture = Image.open(path).convert("RGBA")
    left, top, right, bottom = picture.getchannel("A").point(lambda a: 255 if a > SOLID else 0).getbbox()
    wide, high = (right - left) * ROOM, (bottom - top) * ROOM
    wide, high = max(wide, high * WIDE / HIGH), max(high, wide * HIGH / WIDE)
    x, y = (left + right) / 2, (top + bottom) / 2
    # What does not fit beside is let go: a tile is for telling one from another, not for looking at feet.
    cut = picture.crop(tuple(round(v) for v in (x - wide / 2, y - high / 2, x + wide / 2, y + high / 2))).resize((WIDE, HIGH), Image.LANCZOS)
    name = os.path.splitext(os.path.basename(path))[0]
    cut.save(f"{target}/{name}.webp", "WEBP", quality=82, method=6)
    print(name, os.path.getsize(f"{target}/{name}.webp"))
