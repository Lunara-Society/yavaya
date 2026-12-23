"""«Esto es Yavaya»: what it is, for somebody who has never seen it. A tap that drips in a town at night, a city of glass with a phone for
each district, and Central America with its lights on. Everything happens when Elena says it."""
import math
import os

import numpy as np

from square import where
from told import Film, Reel, Shot, Voice, arrive, around, camera, even, glide, grown, playing, travel

ORDER = [f'1-{n:02d}' for n in range(1, 17)] + ['0-web']
GAPS = {'1-02': 0.7, '1-03': 0.7, '1-04': 0.8, '1-05': 2.3, '1-06': 0.5, '1-07': 0.4, '1-08': 0.4, '1-09': 0.9, '1-10': 0.8, '1-11': 0.9, '1-12': 0.5, '1-13': 0.8, '1-14': 0.6, '1-15': 1.0, '1-16': 1.0, '0-web': 1.0}
# How much of the kitchen's lamp is seen through the window, from the street.
WARM = 0.13
DISTRICTS = (
    ('mercado', 'Mercadito'), ('trabajo', 'Trabajo'), ('servicios', 'Servicios'), ('hogar', 'Hogar'), ('campo', 'Campo'), ('movilidad', 'Movilidad'), ('animales', 'Animales'), ('santuario', 'Santuario'),
    ('diaspora', 'Diáspora'), ('barrio', 'Barrio'), ('comunidad', 'Comunidad'), ('aprender', 'Aprender'), ('negocios', 'Negocios'), ('salud', 'Salud'), ('violeta', 'Violeta'), ('yavayago', 'YavayaGo'),
)
# What is shown of these works on the phone alone: they stay lit when there is no signal (src/hub, "funciona sin internet").
ALONE = ('trabajo', 'servicios', 'hogar', 'campo', 'movilidad', 'animales', 'santuario', 'aprender', 'negocios', 'violeta')
# A line of words is written on the screen as it is said: | starts a new one, / a new row, *gold*, #large, @0.7 how low it stands.
CAPTIONS = {
    '1-01': '@0.70 Esta llave *gotea*/desde hace un mes.',
    '1-02': 'Y quien sabe arreglarla/vive a *tres* *cuadras.*',
    '1-03': 'Lo que nos hace falta/casi siempre está *cerca.*|Lo que falta/es *encontrarnos.*',
    '1-04': 'Para eso existe _',
    '1-05': 'Yavaya es una aplicación/para la gente de *Centroamérica.*|Por dentro es como una *ciudad,*/con *dieciséis* *distritos.*|Y cada uno sirve para algo/de la *vida* *real.*',
    '1-06': 'En el *Mercadito,*/vendés y comprás.|En *Trabajo,* armás/tu hoja de vida.|En *Servicios,* encontrás/quién te ayude.',
    '1-07': 'Está *Hogar,*/para tu casa.|*Campo,*/para la cosecha.|*Movilidad,*/para tu moto.|*Animales,* para los/que viven con vos.',
    '1-08': 'Está *Santuario,* para encender/una vela por alguien.|Y *Diáspora,* para quien se fue/lejos y quiere seguir cerca.',
    '1-09': '¿Y cómo sabés/a dónde ir?|No tenés/que *saberlo.*',
    '1-10': 'En la primera pantalla/hay una sola pregunta.|#¿Qué/#*necesitás?*',
    '1-11': 'Contestala/como hablás.|*«Se* *fue* *la* *luz».*|*«Vendo* *mi* *bici».*|*«Quiero* *aprender*/*inglés».*',
    '1-12': 'Una brújula de oro *gira,*|y te lleva/a lo que te *sirve,*|con lo que dijiste/ya *escrito.*',
    '1-13': '¿Te cuesta escribir?/*Hablale.*|¿Te cuesta leer?/Te lo lee en *voz* *alta.*',
    '1-14': 'Muchas de sus herramientas/funcionan *sin* *señal.*|Y empezar/*no* *cuesta* *nada.*',
    '1-15': '@0.70 No tenés que saber/de tecnología.|Solo tenés que saber/*qué* *te* *hace* *falta.*',
    '1-16': '_ *Centroamérica*/en un solo lugar.',
    '0-web': 'La aplicación llega pronto/a *Google* *Play.*|Mientras tanto, podés/entrar *gratis* en|#*yavaya.lat*{3}',
}


def below_words(eye, x=0.0, fov=43, top=0.195, tall=892 / 412):
    """Where to look, from `eye`, at a phone that stands at `x`, so that its upper edge stays just under what is written."""
    _, high, far = eye
    return x, high + far * math.tan(math.atan((tall - high) / far) - math.atan((1 - 2 * top) * math.tan(math.radians(fov / 2)))), 0


def build_town(folder, scene):
    import bpy
    from glass import flat
    from stuff import Matter
    from town import PITCH, Town, dusk, golden_way, lantern, moon, volcano
    dusk()
    town = Town()
    volcano(-150, -520, 330, 150)
    volcano(210, -640, 300, 95, 5)
    moon()
    for x, z in ((-20.5, 4), (20.5, -37), (-20.5, -78), (20.5, -119), (20.5, 4), (-20.5, -37), (61.5, -78), (-61.5, -37)):
        lantern(x, z)
    lantern(-4.9, 1.0, 3.7, 60)
    # The window of our house, with the other film in it: the kitchen, and a lamp that is on in there.
    x, y, w, h = Town.HOLE
    m = Matter('window')
    town.picture = m.node('TexImage', image=bpy.data.images.new('nothing yet', 8, 8), extension='EXTEND')
    lamp_on = m.mixed(m.between(m.node('TexCoord').outputs['UV'], 0.0, 1.0), (1.0, 0.36, 0.085), (1.0, 0.52, 0.17))
    both = m.node('Mix', data_type='RGBA', blend_type='ADD')
    m.link(m.dial('warm'), both.inputs['Factor']).link(town.picture.outputs[0], both.inputs[6]).link(lamp_on, both.inputs[7])
    m.give(Base_Color=(0, 0, 0), Roughness=0.5, Specular_IOR_Level=0.0, Emission_Color=both.outputs[2], Emission_Strength=1.0)
    pane = flat('window', np.array([(x - w / 2, y - h / 2), (x + w / 2, y - h / 2), (x + w / 2, y + h / 2), (x - w / 2, y + h / 2)]), 0.03, m.it, np.array([(0, 0), (1, 0), (1, 1), (0, 1)], float))
    pane.location.z = 0.14
    town.window = m
    # The lines from who needs to who knows: along the streets, as somebody would walk. When each one leaves, and where it goes.
    across, along = lambda j: 20.5 + PITCH * j, lambda k: 3.6 - PITCH * k

    def walk(k1, x1, side1, j, k2, x2, side2):
        corners = [] if k1 == k2 else [(across(j), along(k1)), (across(j), along(k2))]
        return [(x1, along(k1) + side1 * 2.2), (x1, along(k1)), *corners, (x2, along(k2)), (x2, along(k2) + side2 * 2.2)]
    ways = [walk(0, -3.1, -1, 0, 2, 35.0, -1), walk(1, -14, 1, -1, 3, -33, -1), walk(2, 6, -1, 0, 0, 34, -1), walk(3, 12, 1, 0, 1, 50, 1), walk(1, 5, -1, -1, 0, -40, -1), walk(4, -8, 1, 0, 3, 38, -1), walk(2, -30, -1, -1, 4, -4, 1), walk(5, 30, 1, 0, 4, 8, -1), walk(3, 60, 1, 1, 1, 78, -1), walk(4, -48, 1, -1, 2, -10, 1), walk(5, -22, 1, -1, 5, 10, -1)]
    town.ways = [golden_way(points, f'way {i}', 0.20 if i == 0 else 0.26) for i, points in enumerate(ways)]

    def nearest(point):
        fronts = {key: thing.matrix_world.translation for key, thing in town.houses.items() if key != 'ours'}
        return min(fronts, key=lambda key: math.hypot(fronts[key].x - point[0], -fronts[key].y - point[1]))
    bpy.context.view_layer.update()
    town.ends = [(nearest(points[0]) if i else 'ours', nearest(points[-1])) for i, points in enumerate(ways)]
    chance = np.random.default_rng(3)
    town.first = {key: thing.color[3] for key, thing in town.houses.items()}
    town.last = {key: float(chance.uniform(0.5, 1.0)) if chance.random() < 0.86 else 0.0 for key in town.houses}
    scene.view_settings.view_transform, scene.view_settings.look, scene.view_settings.exposure = 'AgX', 'AgX - Medium High Contrast', 0.7
    return town


def build_city(folder, scene):
    from city import City
    from glass import Slab
    city = City(DISTRICTS, os.path.join(folder, 'fonts', 'fraunces-480.ttf'))
    # Two more beside ours, for when three people ask at once.
    for name, x in (('left', -1.42), ('right', 1.42)):
        slab = city.slabs[name] = Slab(name)
        slab.stand(x, 0, -x * 6)
        city.lamps[0][0].light_linking.receiver_collection.objects.link(slab.parts[1])
        for member in city.lamps[0][0].light_linking.receiver_collection.collection_objects:
            member.light_linking.link_state = 'EXCLUDE'
    scene.view_settings.view_transform, scene.view_settings.look, scene.view_settings.exposure = 'Khronos PBR Neutral', 'None', 0.35
    return city


def build_land(folder, scene):
    from land import Land
    land = Land(os.path.join(folder, 'relief'))
    land.way = land.road()
    scene.view_settings.view_transform, scene.view_settings.look, scene.view_settings.exposure = 'AgX', 'AgX - Medium High Contrast', 0.6
    return land


CHORDS = {'am': (57, 60, 64, 69, 72), 'f': (53, 57, 60, 65, 69), 'c': (55, 60, 64, 67, 72), 'g': (55, 59, 62, 67, 71), 'dm': (57, 62, 65, 69, 74), 'em': (55, 59, 64, 67, 71)}
BASS = {'am': 45, 'f': 41, 'c': 48, 'g': 43, 'dm': 50, 'em': 40}
FIGURE = (0, 2, 3, 2, 4, 3, 2, 3)


def score(at):
    """What plays: the drop falls once a second, and everything else is counted from it, until the tap is mended and it is quiet."""
    chance = np.random.default_rng(12)
    cues = []
    # The drop lands nine tenths into each second, and there are two beats for each.
    on_beat = lambda moment: 0.9 + round((moment - 0.9) * 2) / 2
    bar_at = lambda moment: 0.9 + round((moment - 0.9) / 2) * 2

    def bar(moment, note, loud=-12.0, side=0.0, long=1.2, **more):
        cues.append({'at': moment + float(chance.normal(0, 0.005)), 'play': 'marimba', 'note': note, 'loud': loud + float(chance.normal(0, 0.9)), 'side': side, 'long': long, 'room': 0.35, 'hall': 0.45, **more})

    def walk(start, end, chords, loud=-14.0, thin=False):
        """The marimba goes on, a chord every four seconds, with its low note on the first beat."""
        moment, k = bar_at(start), 0
        while moment < end - 0.2:
            chord = CHORDS[chords[k % len(chords)]]
            for i, which in enumerate(FIGURE):
                when = moment + i * 0.5
                if start - 0.3 <= when < end - 0.2 and not (thin and i % 2):
                    bar(when, chord[which], loud + (2.5 if i in (0, 4) else 0), 0.35 * math.sin(i * 1.3 + k), 1.0)
            if moment >= start - 0.3:
                bar(moment, BASS[chords[k % len(chords)]], loud + 3.5, 0.0, 1.7)
                cues.append({'at': moment, 'play': 'strings', 'notes': [BASS[chords[k % len(chords)]], *chord[:4]], 'seconds': min(4.6, end - moment + 0.6), 'loud': loud + 2.0, 'room': 0.2, 'hall': 0.6})
            moment, k = moment + 4, k + 1

    # The kitchen, and then the street at night.
    cues.append({'at': 0, 'play': 'night', 'seconds': at['enters'] + 1, 'loud': -30, 'room': 0, 'hall': 0.1, 'over': True})
    drops = [0.9 + i for i in range(int(at['leaves'] + 5))]
    for i, moment in enumerate(drops):
        far = max(0.0, moment - at['leaves'])
        cues.append({'at': moment, 'play': 'drip', 'loud': -2 - 5.0 * far, 'deep': 0.7 / (1 + far), 'side': 0.1, 'room': 0.7, 'hall': 0.35, 'over': True})
    cues.append({'at': at['leaves'] + 0.2, 'play': 'crickets', 'seconds': at['enters'] - at['leaves'] + 0.6, 'loud': -17, 'side': -0.4, 'room': 0.2, 'hall': 0.8, 'over': True})
    cues.append({'at': at['leaves'] + 0.3, 'play': 'strings', 'notes': (45, 57, 64, 67, 71), 'seconds': 6.0, 'loud': -11, 'hall': 0.7})
    # The line of light goes from our door to theirs: it climbs, and there somebody is home.
    start, stop = at['way']
    many = 7
    for i, note in enumerate((57, 60, 64, 67, 69, 72, 76)):
        bar(start + (stop - start) * i / many, note, -13 + 0.7 * i, -0.5 + i / many, 1.1)
    cues.append({'at': stop + 0.05, 'play': 'roll', 'note': 69, 'seconds': 1.3, 'loud': -11, 'side': 0.4, 'hall': 0.6})
    for i, moment in enumerate(at['others']):
        bar(moment, (64, 69, 72, 67, 76, 71, 74, 79, 76, 81)[i], -14.5, (-0.7, 0.5, -0.2, 0.7, -0.5, 0.2, 0.6, -0.6, 0.3, 0.0)[i], 1.1)
        bar(moment + 2.4, (52, 57, 60, 55, 64, 59, 62, 67, 64, 69)[i], -16.5, (0.5, -0.5, 0.6, -0.3, 0.4, -0.6, 0.0, 0.5, -0.4, 0.3)[i], 1.3)
    cues.append({'at': at['others'][0] - 0.4, 'play': 'strings', 'notes': (41, 53, 60, 64, 69), 'seconds': at['called'] - at['others'][0], 'loud': -10, 'hall': 0.7})
    # Our name.
    cues += [{'at': at['called'], 'play': 'swell', 'seconds': 1.6, 'note': 36, 'loud': -7, 'room': 0}, {'at': at['called'], 'play': 'strings', 'notes': (36, 48, 55, 64, 67, 72), 'seconds': 3.4, 'loud': -5, 'bright': 2600, 'hall': 0.8}]
    for note, side in ((48, 0.0), (60, -0.3), (67, 0.3), (72, 0.0)):
        cues.append({'at': at['called'], 'play': 'roll', 'note': note, 'seconds': 1.9, 'loud': -11, 'side': side, 'hall': 0.6})
    # The city: it counts its districts, and then it walks.
    walk(at['enters'] + 1.6, at['nine'] - 0.6, ('am', 'f', 'c', 'g', 'am', 'f', 'dm', 'g'))
    for i in range(16):
        bar(at['counted'] + 0.13 * i, (57, 60, 64, 65, 69, 72, 76, 77, 81, 77, 81, 84, 81, 84, 86, 88)[i], -13.5 + 0.12 * i, -0.8 + 1.6 * ((i * 5) % 16) / 15, 0.9)
    for i, moment in enumerate(at['said']):
        cues.append({'at': moment - 0.10, 'play': 'blade', 'seconds': 0.55, 'loud': -25, 'side': 0.5 * (-1) ** i, 'room': 0.2, 'hall': 0.5, 'over': True})
        bar(on_beat(moment), (69, 72, 76, 74, 72, 69, 71, 72, 76)[i], -9.5, 0.0, 1.3)
    cues.append({'at': at['candle'] + 0.1, 'play': 'ember', 'seconds': 2.4, 'loud': -15, 'room': 0.2, 'over': True})
    # Where to go? Everything goes out.
    cues += [{'at': at['nine'] - 0.2, 'play': 'strings', 'notes': (50, 57, 62, 65, 72), 'seconds': 3.2, 'loud': -9, 'hall': 0.7}, {'at': at['dark'] + 0.2, 'play': 'swell', 'seconds': 0.9, 'note': 33, 'loud': -9, 'room': 0}]
    for i, note in enumerate((76, 72, 69, 65, 60, 57)):
        bar(at['dark'] + 0.13 * i, note, -13 - 0.8 * i, 0.5 - i * 0.2, 1.1)
    # One question.
    cues += [{'at': at['ten'] + 0.1, 'play': 'strings', 'notes': (48, 55, 64), 'seconds': 3.4, 'loud': -14, 'hall': 0.7}, {'at': at['asks'] - 0.15, 'play': 'touch', 'loud': -3, 'room': 0.3, 'over': True}]
    for note, side in ((48, 0.0), (60, -0.3), (64, 0.3), (72, 0.0)):
        cues.append({'at': at['asks'] + 0.05, 'play': 'roll', 'note': note, 'seconds': 1.5, 'loud': -11, 'side': side, 'hall': 0.6})
    walk(at['asks'] + 2.6, at['twelve'] - 0.1, ('am', 'f', 'c'), -16.5, thin=True)
    for i, moment in enumerate(at['typed']):
        bar(on_beat(moment), (72, 76, 79)[i], -10, (-0.5, 0.0, 0.5)[i], 1.3)
        for k in range(9):
            cues.append({'at': moment + 0.02 + 0.085 * k + float(chance.normal(0, 0.012)), 'play': 'touch', 'loud': -20 + float(chance.normal(0, 1.5)), 'side': (-0.4, 0.0, 0.4)[i], 'room': 0.15, 'over': True})
    # The needle: it runs, it slows, it is there.
    turn, moment = 0.045, at['gira']
    while turn < 0.24:
        cues.append({'at': moment, 'play': 'tick', 'pitch': 1.0, 'loud': -9 - 16 * turn, 'side': 0.15, 'room': 0.25, 'hall': 0.15, 'over': True})
        moment, turn = moment + turn, turn * 1.13
    cues += [{'at': at['opens'], 'play': 'touch', 'loud': -5, 'room': 0.3, 'over': True}, {'at': at['twelve'], 'play': 'strings', 'notes': (45, 57, 60, 64), 'seconds': 3.0, 'loud': -12, 'hall': 0.7}]
    walk(at['opens'] + 0.2, at['fourteen'] - 0.1, ('f', 'c', 'g', 'am'), -15.5)
    # No signal, and they come back one by one; and then all of them, for nothing.
    for i in range(10):
        bar(at['fourteen'] + 0.62 + 0.17 * i, (57, 60, 64, 67, 69, 72, 76, 79, 81, 84)[i], -13, -0.7 + 1.4 * ((i * 7) % 10) / 9, 1.0)
    walk(at['fourteen'] + 0.3, at['home again'] - 0.2, ('f', 'c'), -14)
    cues.append({'at': at['free'], 'play': 'strings', 'notes': (48, 55, 60, 64, 72), 'seconds': 2.4, 'loud': -7, 'bright': 2400, 'hall': 0.8})
    # Back in the kitchen: nothing drips any more. It has to be heard.
    cues.append({'at': at['home again'] - 0.2, 'play': 'night', 'seconds': at['sixteen'] - at['home again'] + 0.6, 'loud': -30, 'room': 0, 'hall': 0.1, 'over': True})
    cues.append({'at': at['out again'] + 0.4, 'play': 'crickets', 'seconds': at['sixteen'] - at['out again'] - 0.2, 'loud': -19, 'side': 0.4, 'room': 0.2, 'hall': 0.8, 'over': True})
    cues.append({'at': at['out again'] + 0.8, 'play': 'strings', 'notes': (41, 53, 57, 60, 64), 'seconds': at['sixteen'] - at['out again'] - 0.6, 'loud': -11, 'hall': 0.7})
    # The whole land.
    cues += [{'at': at['sixteen'], 'play': 'swell', 'seconds': 1.5, 'note': 36, 'loud': -7, 'room': 0}, {'at': at['sixteen'], 'play': 'strings', 'notes': (36, 48, 55, 64, 67, 72), 'seconds': 4.4, 'loud': -5, 'bright': 2600, 'hall': 0.8}]
    for note, side in ((48, 0.0), (60, -0.3), (67, 0.3), (72, 0.0)):
        cues.append({'at': at['sixteen'], 'play': 'roll', 'note': note, 'seconds': 1.8, 'loud': -11, 'side': side, 'hall': 0.6})
    for i in range(14):
        bar(at['sixteen'] + 0.35 + 0.19 * i, (60, 64, 67, 72, 74, 76, 79, 76, 79, 84, 81, 84, 88, 91)[i], -14, -0.8 + 1.6 * i / 13, 1.0)
    walk(at['sixteen'] + 4.0, at['goodbye'] - 0.2, ('f', 'g'), -15.5)
    cues.append({'at': at['goodbye'], 'play': 'strings', 'notes': (36, 48, 55, 60, 64, 72), 'seconds': at['end'] - at['goodbye'] - 1.4, 'loud': -7, 'bright': 2200, 'hall': 0.8})
    for i, note in enumerate((48, 60, 64, 67, 72)):
        bar(at['goodbye'] + 0.09 * i, note, -8 - i, -0.4 + 0.2 * i, 1.8)
    bar(on_beat(at['end'] - 2.2), 84, -12, 0.2, 1.6)
    return cues


def film(folder):
    voice = Voice(os.path.join(folder, 'said.json'), ORDER, first=1.6, gaps=GAPS)
    reel = Reel(os.path.join(folder, 'clips'))
    at, end, word = voice.start, voice.end, voice.word

    # --- The town -------------------------------------------------------------------------------------------------------------------
    called = word('1-04', 'yavaya')
    leaves = at['1-02'] - 0.45
    whole = (0, 2.12, 0.03)
    # So far that the window is the whole picture.
    before = (0, 2.12, 0.03 + 0.8965 / math.tan(math.radians(17)))
    out = camera(
        (leaves, before, whole, 34), (leaves + 1.5, (0.22, 2.32, 5.6), (0.08, 2.1, 0), 40), (leaves + 2.6, (0.1, 5.4, 6.7), (1.2, 1.5, -1.5), 45), (leaves + 3.8, (-2.4, 15, 16), (5, 0, -9), 45),
        (at['1-03'], (-7, 34, 35), (10, 0, -32), 44), (at['1-03'] + 3.0, (-11, 50, 56), (12, 0, -52), 43), (at['1-04'] - 0.2, (-10, 51, 63), (6, 17, -128), 46), (called + 3.6, (-8.4, 52, 67), (5, 25, -130), 46),
    )
    first_way = (word('1-02', 'arreglarla') - 0.1, word('1-02', 'cuadras', end=True) - 0.1)
    others = [at['1-03'] + 0.2 + 0.42 * i for i in range(10)]

    def light_town(town, now):
        times = [first_way, *((start, start + 2.4) for start in others)]
        reached = {}
        for way, (start, stop), (from_, to) in zip(town.ways, times, town.ends):
            part = glide(even((now - start) / (stop - start)))
            way.data.bevel_factor_end = part
            way.hide_render = part <= 0
            reached[from_] = max(reached.get(from_, 0), grown(now, start - 0.3, 0.5))
            reached[to] = max(reached.get(to, 0), grown(now, stop - 0.15, 0.7))
        for key, thing in town.houses.items():
            x, y, _ = thing.location
            far = math.hypot(x, y)
            wave = grown(now, called + 0.10 + far / 210, 0.8)
            lit = max(town.first[key], 0.95 * reached.get(key, 0))
            thing.color[3] = lit + (max(lit, town.last[key]) - lit) * wave

    def go_out(town, now):
        town.show(reel.picture('drips', now), WARM * glide(even((now - leaves - 0.2) / 1.6)))
        light_town(town, now)

    # --- The city of glass ------------------------------------------------------------------------------------------------------------
    five = at['1-05']
    enters = five - 0.75
    names = [('1-06', 'mercadito'), ('1-06', 'trabajo'), ('1-06', 'servicios'), ('1-07', 'hogar'), ('1-07', 'campo'), ('1-07', 'movilidad'), ('1-07', 'animales'), ('1-08', 'santuario'), ('1-08', 'diáspora')]
    said = [word(line, name) for line, name in names]
    lasts = [word('1-06', 'comprás', end=True), word('1-06', 'vida', end=True), end('1-06') - 0.1, word('1-07', 'casa', end=True), word('1-07', 'cosecha', end=True), word('1-07', 'moto', end=True), end('1-07') - 0.2, word('1-08', 'alguien', end=True), end('1-08') + 0.2]
    # From which side each one is looked at: over the right shoulder on the way there, over the left one on the way back.
    sides = [1.0, 0.9, 1.0, 1.0, 0.55, -0.45, -1.0, -1.05, -0.5]

    def stand(i, side, far=4.45, high=1.45):
        x, z, _ = where(i)
        return (x + side * 1.12, high, z + far), (x + side * 0.05, 1.15, z)
    above, over = (0, 11.4, 9.4), (0, 1.35, -12.2)
    keys = [
        (enters, (0, 1.99, 0.90), (0, 1.99, 0), 43), (five + 0.35, (0, 1.95, 1.15), (0, 1.95, 0), 43), (five + 2.7, (0.0, 1.22, 4.75), below_words((0.0, 1.22, 4.75)), 43), (word('1-05', 'por') + 0.1, (0, 1.30, 4.95), below_words((0, 1.30, 4.95)), 43),
        (word('1-05', 'ciudad'), (0, 4.6, 6.2), (0, 1.2, -5.5), 40), (word('1-05', 'distritos'), above, over, 31), (word('1-05', 'sirve'), (0, 11.0, 9.2), (0, 1.3, -12.0), 31),
        (said[0] - 1.1, (-0.5, 5.6, 2.8), (-1.2, 1.2, -6.5), 37),
    ]
    for i, side in enumerate(sides):
        eye, aim = stand(i, side)
        calm, _ = stand(i, side - 0.20 if i < 7 else side + 0.55 if i == 8 else side + 0.15, 4.25)
        keys += [(said[i] - 0.05, eye, aim, 43, 0.012), (max(lasts[i], said[i] + 0.9), calm, aim, 43, 0.012)]
    nine, ten = at['1-09'], at['1-10']
    asks = word('1-10', 'necesitás')
    keys += [
        (nine + 0.75, (-1.6, 3.6, -11.4), (-0.7, 1.4, -18), 42), (nine + 1.5, (-0.5, 8.4, -1.5), (0, 1.2, -15), 36), (word('1-09', 'no'), above, over, 31), (word('1-09', 'saberlo') + 0.2, (0, 9.6, 9.6), (0, 1.2, -9), 33),
        (ten + 0.2, (0, 1.30, 5.0), (0, 1.09, 0), 43), (asks - 0.9, (0.10, 1.34, 4.5), (0, 1.12, 0), 43), (asks + 0.5, (0.12, 1.62, 3.45), (0, 1.40, 0), 43),
    ]
    eleven, twelve, thirteen, fourteen = at['1-11'], at['1-12'], at['1-13'], at['1-14']
    fue, vendo, quiero = word('1-11', 'se'), word('1-11', 'vendo'), word('1-11', 'quiero')

    def before_phone(x, far=4.35, side=0.35, high=1.32):
        eye = (x * 0.98 + side, high, far)
        return eye, below_words(eye, x)
    keys += [
        (eleven + 0.2, (0.12, 1.60, 3.55), (0, 1.38, 0), 43), (fue - 0.15, *before_phone(-1.42, side=-0.30), 43), (vendo - 0.55, *before_phone(-1.42, 4.2, -0.18), 43), (vendo + 0.1, *before_phone(0, 4.3, 0.0), 43), (quiero - 0.4, *before_phone(0, 4.2, 0.05), 43),
        (quiero + 0.3, *before_phone(1.42, 4.3, 0.18), 43), (end('1-11') - 0.1, *before_phone(1.42, 4.15, 0.28), 43),
        (word('1-12', 'brújula') + 0.15, *before_phone(0, 2.30, 0.30, 1.72), 43, 0.012), (word('1-12', 'gira', end=True) + 0.1, *before_phone(0, 2.12, 0.16, 1.68), 43, 0.012), (word('1-12', 'sirve') + 0.1, *before_phone(0, 4.3, -0.05, 1.24), 43),
        (word('1-12', 'dijiste'), *before_phone(0, 3.25, -0.20, 1.34), 43, 0.006), (end('1-12') + 0.1, *before_phone(0, 3.05, -0.30, 1.33), 43, 0.006),
        (thirteen + 0.05, *before_phone(1.42, 4.2, 0.25), 43), (word('1-13', 'hablale', end=True) + 0.1, *before_phone(1.42, 3.95, 0.12), 43), (word('1-13', 'leer') + 0.15, *before_phone(-1.42, 4.1, -0.25), 43), (end('1-13') + 0.1, *before_phone(-1.42, 3.85, -0.10), 43),
        (fourteen + 0.9, (-0.2, 6.4, 7.2), (0, 1.1, -7.5), 38), (word('1-14', 'funcionan') + 0.4, (0.3, 11.2, 9.6), (0, 1.35, -12.0), 31.5), (end('1-14') + 1.2, (-0.5, 10.4, 7.6), (0, 1.3, -12.6), 31.5),
    ]
    walk = camera(*keys)
    dark, counted = word('1-09', 'no') + 0.25, word('1-05', 'con')
    plays = {
        'mercado': [(said[0] - 1.9, 'mercado')], 'trabajo': [(said[1] - 0.45, 'trabajo')], 'servicios': [(said[2] - 0.5, 'servicios', 1.5)], 'hogar': [(said[3] - 0.95, 'hogar', 1.25)], 'campo': [(said[4] - 0.8, 'campo', 1.3)],
        'movilidad': [(said[5] - 0.6, 'movilidad', 1.2)], 'animales': [(said[6] - 0.7, 'animales')], 'santuario': [(word('1-08', 'encender') - 1.35, 'santuario')], 'diaspora': [(said[8] - 1.0, 'diaspora')],
        # A play of no speed is a screen that waits: it takes the place of the one before while nobody looks.
        'ours': [(enters, 'home'), (dark, 'question', 0), (asks - 3.05, 'question'), (vendo - 0.25, 'bike'), (quiero + 1.2, 'swing', 0), (word('1-12', 'gira') - 0.55, 'swing'), (fourteen - 0.2, 'home')],
        'left': [(fue - 0.25, 'light'), (thirteen, 'read', 0), (word('1-13', 'leer') - 0.35, 'read')], 'right': [(quiero - 0.3, 'english'), (twelve + 0.6, 'spoken', 0), (thirteen - 0.2, 'spoken')],
    }

    def go_through(city, now):
        for key, slab in city.slabs.items():
            clip, seconds = playing(plays.get(key, [(0, key)]), now)
            slab.show(reel.picture(clip, seconds))
        for i, (key, _) in enumerate(DISTRICTS):
            # One after another as they are counted; dark when nobody has to know where to go; and at the end first those that need no signal.
            up = grown(now, counted + 0.13 * i, 0.55)
            x, z, _ = where(i)
            down = grown(now, dark + (z + 21) / 15 * 0.9, 0.5)
            again = grown(now, fourteen + 0.55 + 0.17 * ALONE.index(key), 0.6) if key in ALONE else grown(now, word('1-14', 'empezar') + 0.1 * i / 4, 0.7)
            city.light(key, 1.0 * (up * (1 - down) + again))
        beside = grown(now, eleven - 0.1, 0.8) * (1 - grown(now, fourteen + 0.1, 0.6))
        for name in ('left', 'right'):
            city.light(name, beside)
            city.slabs[name].it.hide_render = beside <= 0
            for part in city.slabs[name].parts:
                part.hide_render = beside <= 0
        city.light('ours', 1.0)
        lit = grown(now, word('1-05', 'dentro') - 0.2, 2.6, travel) * (1 - grown(now, dark, 1.3, travel)) + grown(now, word('1-14', 'empezar') - 0.2, 1.6, travel)
        city.reach(-3 + 28 * min(1, lit))

    # --- Back in the kitchen -------------------------------------------------------------------------------------------------------------
    fifteen, sixteen = at['1-15'], at['1-16']
    home_again = fifteen - 0.55
    opens = fifteen + 2.0
    back = camera((opens, before, whole, 34), (opens + 1.9, (0.25, 2.30, 5.3), (0.05, 2.08, 0), 41), (sixteen + 0.2, (0.42, 2.36, 6.25), (0.02, 2.06, 0), 45))

    def come_back(town, now):
        town.show(reel.picture('mended', now - home_again + 0.2), WARM * glide(even((now - opens - 0.1) / 1.6)))
        light_town(town, now)

    # --- The land ------------------------------------------------------------------------------------------------------------------------
    rises = sixteen - 0.45
    last = end('0-web') + 2.6
    land_view = camera(
        (rises, around((-0.62, 0.0, -0.26), 60, 30, 2.9), (-0.62, 0.0, -0.26), 37), (sixteen + 2.9, around((-0.21, 0.0, -0.24), 53, 48, 6.15), (-0.21, 0.0, -0.24), 36), (last, around((-0.18, 0.0, -0.27), 45, 53, 6.4), (-0.18, 0.0, -0.27), 36),
    )

    def light_land(land, now):
        land.wake(grown(now, sixteen - 0.1, 3.0, travel))
        land.way.data.bevel_factor_end = grown(now, sixteen - 0.2, 3.1, travel)

    shots = [
        Shot('the tap drips', 'plate', 0.0, clip='drips'),
        Shot('out of the window', 'town', leaves - 0.45, lambda now: out(now), go_out, fade=0.45),
        Shot('the city', 'city', enters, lambda now: walk(now), go_through, fade=0.65),
        Shot('it does not drip', 'plate', home_again, clip='mended', fade=0.6),
        Shot('the street', 'town', opens - 0.45, lambda now: back(now), come_back, fade=0.45),
        Shot('the land', 'land', rises, lambda now: land_view(now), light_land, fade=0.55),
    ]
    signs = [{'at': called, 'until': five - 0.1, 'y': 0.24, 'wide': 0.74}, {'at': sixteen, 'until': last, 'y': 0.135, 'wide': 0.62}]
    # --- What is heard ------------------------------------------------------------------------------------------------------------------
    cues = score({
        'leaves': leaves, 'way': first_way, 'others': others, 'called': called, 'enters': enters, 'city': word('1-05', 'dentro'), 'counted': counted, 'said': said, 'six': at['1-06'], 'nine': nine, 'dark': dark, 'ten': ten, 'asks': asks,
        'typed': (fue, vendo, quiero), 'gira': word('1-12', 'gira') - 0.25, 'opens': word('1-12', 'gira') + 1.45, 'twelve': twelve, 'thirteen': thirteen, 'fourteen': fourteen, 'free': word('1-14', 'empezar'), 'home again': home_again,
        'out again': opens, 'sixteen': sixteen, 'candle': word('1-08', 'encender') - 0.10, 'goodbye': word('0-web', 'yavaya'), 'end': last,
    })
    captions = [(line, CAPTIONS[line], 0.232 if line in ('1-16', '0-web') else 0.135) for line in ORDER]
    return Film('yavaya', last, shots, voice, {'town': build_town, 'city': build_city, 'land': build_land}, captions, signs, cues)
