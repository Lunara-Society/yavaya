import sys
import json
d=json.load(open(sys.argv[1].rstrip('/')+'/body.json'))
src=f"""/**
 * The body of Salud's "¿Dónde te duele?": one human figure, neutral like a shop mannequin,
 * each vertex tagged with the zone it belongs to (zones.ts).
 *
 * Made from MakeHuman's base mesh, which its authors released as CC0 (public domain):
 * github.com/makehumancommunity/makehuman, LICENSE.ASSETS.md. Softened, posed and divided by
 * app-next/tools/body (build.py, zones.py, export.py, write.py); do not edit by hand.
 *
 * Layout of `data` (base64, little endian): vertices x 3 int16 positions (÷ 30000, feet -1 to
 * head +1), vertices x 4 int8 (normal x, y, z and the zone), triangles x 3 uint16 indices.
 */
export const BODY = {{
  vertices: {d['vertices']},
  triangles: {d['triangles']},
  /** Each zone's middle and how far it reaches, where its light sits and its label points. */
  centres: {json.dumps({int(k):v for k,v in d['centres'].items()})} as Record<number, [number[], number[]]>,
  data: '{d['data']}',
}} as const;
"""
open('/home/user/yavaya/app-next/src/engine/bodyMesh.ts','w').write(src)
