"""«La vida no viene con instrucciones»: a long corridor at night, and in it what every house has: a tap that drips, boards that will be
a table, a bill, a motorcycle, a strange message. First the thing itself; then the app's real screen, in the hand, in front of it. And
three that matter most: a name, a window where the sun comes up, a bench. In the end the phone is put down. Elena says when."""

import math
import os

import numpy as np

from told import FPS, Film, Reel, Shot, Voice, around, camera, even, glide, grown, playing, travel

HERE = os.path.dirname(os.path.abspath(__file__))
ORDER = [f'3-{n:02d}' for n in range(1, 16)] + ['0-web']
GAPS = {'3-02': 0.9, '3-03': 1.0, '3-04': 1.0, '3-05': 1.0, '3-06': 1.0, '3-07': 0.95, '3-08': 1.0, '3-09': 0.6, '3-10': 1.0, '3-11': 0.9, '3-12': 1.7, '3-13': 1.2, '3-14': 1.3, '3-15': 1.4, '0-web': 0.9}
PHONE, HAND = 0.078, 0.37
CAPTIONS = {
    '3-01': 'La *vida* no viene/con *instrucciones.*|Así que/las *hicimos.*',
    '3-02': 'La llave *gotea.*|La abrís en/*tres* *dimensiones,*|mirás qué/está *fallando,*|y la arreglás/*paso* *a* *paso.*',
    '3-03': 'Necesitás/una *mesa.*|Decís el *tamaño,*|y te da los *cortes,*/la *lista* de compras,|y cómo se *arma.*|Y antes de gastar,|probás cuánto *peso*/aguanta.',
    '3-04': 'El recibo de la *luz*/subió.|Tocás lo que/tenés en *casa,*|y mirás cuánto/te *cuesta* cada cosa/al mes.',
    '3-05': 'Tu *moto* te dice/cuándo le toca|la *cadena,* el *aceite*/y los *frenos.*|Y cuánto te cuesta/cada *kilómetro.*',
    '3-06': 'Te llegó un/mensaje *raro.*|Lo pegás, y te enseña/qué lo *delata.*|Antes de que/sea *tarde.*',
    '3-07': 'Te dieron un papel/que no *entendés.*|Le apuntás la *cámara,*|y el teléfono te lo *lee*/en voz alta.|Si viene en *inglés,*|te lo pasa/al *español.*',
    '3-08': 'Mañana tenés/una *entrevista.*|Hoy la *practicás.*|Te pregunta,/contestás,|y te dice/qué *mejorar.*',
    '3-09': '¿Y en *inglés?*|Decís la frase,|y cada palabra que/se te *entendió*|se vuelve *de* *oro.*',
    '3-10': 'Pero hay *tres*/que son las que/*más* queremos.',
    '3-11': 'Hay gente grande/que nunca pudo/aprender a *leer.*|Aquí se empieza por/lo primero que/es de uno:|*su* *nombre.*|Lo escribe con el dedo,/en *oro,*|hasta que le sale/*solo.*',
    '3-12': 'Hay quien/vive *solo.*|Cada mañana/levanta su *sol.*|Y los suyos,/aunque estén lejos,|ven la *luz* encendida,|y saben que/*amaneció* *bien.*',
    '3-13': 'Y nadie debería ir/*solo* al hospital.|Podés pedir que/alguien te *acompañe.*|O podés ser *vos*/quien acompaña.',
    '3-14': 'Esto no lo hicimos/para que pasés/más tiempo/en el *teléfono.*|Lo hicimos para que/te *sirva*|cuando lo *soltás.*',
    '3-15': '_ *Centroamérica*/en un solo lugar.',
    '0-web': 'La aplicación llega pronto/a *Google* *Play.*|Mientras tanto, podés/entrar *gratis* en|#*yavaya.lat*{3}',
}


def build_house(folder, scene):
    from glass import Slab
    from house import House
    house = House(folder)
    house.hand, house.laid = Slab('hand', PHONE), Slab('laid', PHONE)
    house.spared(house.hand)
    for light in (house.yard, house.warm, house.ray):
        house.hand.spared(light)
    scene.view_settings.view_transform, scene.view_settings.look, scene.view_settings.exposure = 'AgX', 'AgX - Medium High Contrast', 0.12
    return house


def build_land(folder, scene):
    from land import Land
    land = Land(os.path.join(folder, 'relief'))
    land.way = land.road()
    scene.view_settings.view_transform, scene.view_settings.look, scene.view_settings.exposure = 'AgX', 'AgX - Medium High Contrast', 0.6
    return land


# Where along the corridor each thing is (house.py puts them there).
AT = {'tap': 0.0, 'table': 3.1, 'light': 6.3, 'moto': 9.6, 'papers': 12.8, 'chairs': 15.8, 'slate': 18.8, 'window': 21.6, 'bench': 24.6}


def by(name, eye, aim):
    """A place near a thing: to its right, up, and out from the wall."""
    x = AT[name]
    return (x + eye[0], *eye[1:]), (x + aim[0], *aim[1:])


# How each thing is seen before its phone, and with what lens.
SEEN = {
    'tap': (*by('tap', (0.24, 1.27, 1.16), (-0.02, 1.13, 0.16)), 42), 'table': (*by('table', (0.06, 1.46, 3.75), (0.0, 0.78, 0.3)), 44), 'light': (*by('light', (0.12, 1.56, 1.95), (-0.10, 1.50, 0.0)), 42),
    'moto': (*by('moto', (-0.55, 1.18, 3.30), (-0.05, 0.60, 0.5)), 42), 'night': (*by('papers', (-0.22, 1.30, 0.92), (-0.27, 0.78, 0.22)), 40), 'letter': (*by('papers', (0.24, 1.38, 0.98), (0.20, 0.76, 0.22)), 40),
    'chairs': (*by('chairs', (0.10, 1.36, 3.10), (0.0, 0.80, 0.4)), 46), 'slate': (*by('slate', (0.10, 1.28, 1.80), (0.0, 0.98, 0.16)), 44), 'window': (*by('window', (0.06, 1.56, 3.05), (0.0, 1.46, -2.0)), 44),
    'bench': (*by('bench', (-0.10, 1.28, 3.15), (0.0, 0.66, 0.3)), 42), 'made': (*by('table', (0.38, 1.42, 2.55), (0.05, 0.80, 0.9)), 44),
}

# The music: a slow waltz of the night, one marimba and what it has under it.
BEAT = 0.46
CHORDS = {'c': (60, 64, 67, 72, 76), 'am': (57, 60, 64, 69, 72), 'f': (57, 60, 65, 69, 72), 'g': (59, 62, 67, 71, 74), 'em': (59, 64, 67, 71, 76), 'dm': (57, 62, 65, 69, 74)}
BASS = {'c': 48, 'am': 45, 'f': 41, 'g': 43, 'em': 40, 'dm': 50}
FIGURES = ((3, 1, 2), (4, 2, 1), (2, 3, 1), (3, None, 2))
WALTZ = ('am', 'f', 'c', 'g', 'am', 'dm', 'g', 'c')


def score(at):
    """What is heard under Elena: a drop, a switch for each lamp, boards that find their place, what the phone is touched for; and when
    three lamps are left, almost nothing, until it is morning."""
    chance = np.random.default_rng(41)
    cues = []

    def bar(moment, note, loud=-12.0, side=0.0, long=1.3, **more):
        cues.append({'at': moment + float(chance.normal(0, 0.005)), 'play': 'marimba', 'note': note, 'loud': loud + float(chance.normal(0, 0.8)), 'side': side, 'long': long, 'room': 0.35, 'hall': 0.45, **more})

    def thing(moment, play, loud, **more):
        cues.append({'at': moment, 'play': play, 'loud': loud, 'room': 0.3, 'hall': 0.14, 'over': True, **more})

    def held(moment, seconds, notes, loud=-10.0, bright=1500):
        cues.append({'at': moment, 'play': 'strings', 'notes': notes, 'seconds': seconds, 'loud': loud, 'bright': bright, 'hall': 0.7})

    def waltz(start, end, loud=-14.5, thin=False, first=0):
        moment, k = start, first
        while moment + BEAT * 2 < end:
            chord = WALTZ[k % len(WALTZ)]
            bar(moment, BASS[chord], loud + 3.0, -0.1, 1.8)
            for i, which in enumerate(FIGURES[(k + k // 4) % 4]):
                if which is not None and not (thin and i == 1):
                    bar(moment + BEAT * i, CHORDS[chord][which], loud + (1.5 if i == 0 else 0), 0.3 * math.sin(i * 1.4 + k), 1.2)
                    if not thin and i == 2:
                        bar(moment + BEAT * 2.5, CHORDS[chord][min(4, which + 1)], loud - 3, 0.25, 0.9)
            if k % 2 == 0:
                held(moment, min(BEAT * 6 + 0.5, max(1.0, end - moment + 0.4)), (BASS[chord], *CHORDS[chord][:3]), loud + 1.0, 1300)
            moment, k = moment + BEAT * 3, k + 1
        return k

    thing(0.0, 'night', -29, seconds=at['ten'] + 1, hall=0.1)
    for moment in at['drops']:
        thing(moment, 'drip', -9 if moment < at['hall'] else -13, side=-0.05)
    thing(at['first'], 'switch', -5)
    held(at['first'], at['hall'] - at['first'] + 0.4, (45, 52, 57, 60), -12, 1200)
    for k, moment in enumerate(at['bulbs']):
        thing(moment, 'switch', -8 - 1.6 * k, side=0.1 + 0.08 * k, room=0.35, hall=0.12 + 0.07 * k)
        bar(moment + 0.02, (57, 60, 64, 69, 72, 76, 81, 84, 88)[k], -11, -0.4 + 0.1 * k, 1.4)
    held(at['hall'], 3.6, (45, 52, 57, 60, 64), -7, 2200)
    k = waltz(at['two'] - 0.2, at['ten'] - 0.5, -15.5)
    for k, moment in enumerate(at['moves']):
        thing(moment, 'blade', -31, seconds=0.5, side=0.4, hall=0.4)
    for moment in at['taps']:
        thing(moment, 'touch', -9)
    for k, moment in enumerate(at['boards']):
        thing(moment, 'seat', -13 + (k == 11) * 5, weight=0.35 + 0.02 * k, side=(-0.3, 0.3)[k % 2])
        bar(moment, (57, 60, 64, 67, 69, 72, 74, 76, 79, 81, 84, 88)[k], -16, (-0.3, 0.3)[k % 2], 0.6)
    thing(at['arrives'], 'buzz', -7, times=2, side=-0.2)
    for k, moment in enumerate(at['words']):
        bar(moment, (72, 76, 79, 84, 88)[k % 5], -9.5, 0.0, 1.0)
    # The lamps go out, and three are left.
    for k, moment in enumerate(at['out']):
        thing(moment, 'switch', -14, side=-0.6 + 0.1 * k, hall=0.35)
    for k, moment in enumerate(at['three']):
        thing(moment, 'switch', -7, side=0.1 + 0.2 * k, hall=0.3)
        bar(moment + 0.02, (69, 72, 76)[k], -10, 0.1 + 0.2 * k, 2.0)
    held(at['ten'], at['eleven'] - at['ten'] + 0.8, (45, 57, 60, 64), -11, 1200)
    waltz(at['eleven'] + 0.2, at['writes'][0] - 0.3, -18.0, thin=True)
    for k, moment in enumerate(at['writes']):
        bar(moment, (60, 64, 67, 72, 76, 79, 84)[k], -10.5, -0.35 + 0.1 * k, 1.5)
        thing(moment, 'touch', -20)
    held(at['writes'][0], at['twelve'] - at['writes'][0] + 0.5, (48, 55, 60, 64, 67), -10, 1900)
    # The sun.
    held(at['twelve'], at['sun'] - at['twelve'] + 0.6, (45, 52, 57, 60), -13, 1100)
    cues.append({'at': at['sun'], 'play': 'swell', 'seconds': 2.2, 'note': 36, 'loud': -10, 'room': 0})
    held(at['sun'], at['thirteen'] - at['sun'], (41, 53, 60, 65, 69, 72), -7, 2300)
    for k, note in enumerate((60, 65, 69, 72, 77, 81, 84)):
        bar(at['sun'] + 0.34 * k, note, -14 + 0.4 * k, -0.5 + 0.16 * k, 1.5)
    for k, wait in enumerate((1.4, 2.7, 4.3, 6.1, 9.0, 12.4, 15.0)):
        thing(at['sun'] + wait, 'bird', -24 - k % 3, seed=21 + k, side=(-0.7, 0.6, 0.1, -0.4, 0.8, -0.8, 0.3)[k], hall=0.5)
    for k in range(at['lights']):
        bar(at['far'] + 0.13 * k, 84 + (0, 3, 7, 12, 15)[k % 5], -22, 0.5 * math.sin(k * 2.1), 0.7)
    waltz(at['thirteen'] + 0.1, at['beside'] - 0.3, -17.5, thin=True, first=2)
    thing(at['beside'] + 0.32, 'seat', -13, weight=0.4)
    held(at['beside'] + 0.3, at['fourteen'] - at['beside'] + 0.5, (48, 55, 60, 64, 67), -8, 2200)
    bar(at['beside'] + 0.34, 67, -9, -0.2, 1.8)
    bar(at['beside'] + 0.40, 72, -9, 0.2, 1.8)
    waltz(at['fourteen'] + 0.1, at['lets go'] - 0.4, -15.0, first=2)
    thing(at['lets go'] + 0.62, 'seat', -7, weight=0.5)
    held(at['lets go'] + 0.4, at['fifteen'] - at['lets go'] + 0.6, (45, 52, 57, 60, 64), -9, 1800)
    # All of it, from above.
    cues.append({'at': at['fifteen'], 'play': 'swell', 'seconds': 1.2, 'note': 36, 'loud': -8, 'room': 0})
    held(at['fifteen'], 4.4, (36, 48, 55, 64, 67, 72), -5, 2600)
    for k in range(14):
        bar(at['fifteen'] + 0.25 + 0.19 * k, (60, 64, 67, 72, 74, 76, 79, 76, 79, 84, 81, 84, 88, 91)[k], -13.5, -0.8 + 1.6 * k / 13, 1.0)
    waltz(at['fifteen'] + 3.6, at['goodbye'] - 0.3, -16.5, thin=True, first=2)
    held(at['goodbye'], at['end'] - at['goodbye'] - 1.4, (36, 48, 55, 60, 64, 72), -7, 2200)
    for k, note in enumerate((48, 60, 64, 67, 72)):
        bar(at['goodbye'] + 0.09 * k, note, -8 - k, -0.4 + 0.2 * k, 1.8)
    bar(at['end'] - 2.1, 84, -12, 0.2, 1.6)
    return cues


def film(folder):
    voice = Voice(os.path.join(folder, 'said.json'), ORDER, first=1.9, gaps=GAPS)
    reel = Reel(os.path.join(folder, 'clips'))
    at, end, word = voice.start, voice.end, voice.word
    one = 1 / FPS
    line = {n: at[f'3-{n:02d}'] for n in range(1, 16)}
    done = {n: end(f'3-{n:02d}') for n in range(1, 16)}

    def in_front(eye, aim, far=HAND):
        way = np.subtract(aim, eye)
        return tuple(np.add(eye, way / np.linalg.norm(way) * far))

    # --- When the hand has the phone, and what is on it ----------------------------------------------------------------------------------
    opens, tamano, arma, probas = word('3-02', 'abrís'), word('3-03', 'decís'), word('3-03', 'cómo'), word('3-03', 'probás')
    tocas, dice, pega = word('3-04', 'tocás'), word('3-05', 'la') - 0.1, word('3-06', 'pegás')
    apunta, comes = word('3-07', 'apuntás'), word('3-07', 'si')
    hoy, english = word('3-08', 'hoy'), line[9]
    nombre, solo = word('3-11', 'uno'), word('3-11', 'hasta')
    levanta, lejos, far = word('3-12', 'levanta'), word('3-12', 'suyos'), word('3-12', 'ven')
    pedir, vos = word('3-13', 'pedir'), word('3-13', 'o')
    suelta = word('3-14', 'cuando')
    # (it comes, it goes): what the hand does.
    hands = [(opens - 0.55, done[2] + 0.15), (tamano - 0.5, arma - 0.45), (probas - 0.6, done[3] + 0.15), (tocas - 0.5, done[4] + 0.15), (dice - 0.5, done[5] + 0.15), (pega - 0.6, done[6] + 0.12), (apunta - 0.5, done[7] + 0.15),
             (hoy - 0.45, done[8] + 0.05), (english + 0.10, done[9] + 0.20), (nombre - 0.45, solo + 0.05), (levanta - 1.35, lejos + 0.15), (pedir - 0.5, vos - 0.25), (line[14] - 0.75, suelta - 0.35)]
    plays = [(opens - 0.55, 'open'), (word('3-02', 'arreglás') - 0.9, 'mend'), (tamano - 0.6, 'table'), (probas - 0.7, 'holds'), (tocas - 0.55, 'power'), (dice - 2.6, 'moto'), (pega - 0.75, 'trick'), (apunta - 0.3, 'paper'), (comes - 0.1, 'foreign'),
             (word('3-08', 'pregunta') - 1.2, 'interview'), (english + 0.05, 'english'), (nombre - 0.2, 'name'), (levanta - 1.35, 'sunrise'), (pedir - 0.6, 'company'), (line[14] - 0.8, 'home')]

    def low(now):
        """How far below the picture the hand is: 1 out of it, 0 where one reads."""
        part = 1.0
        for come, go in hands:
            part = min(part, 1 - grown(now, come, 0.75) if now < go else grown(now, go, 0.6, travel))
        return part

    # --- The way through the house -----------------------------------------------------------------------------------------------------------
    hall = word('3-01', 'así') - 0.1

    def still(when, name, near=0.0, side=0.0, opened=0.003):
        """In front of a thing, `near` of the way to it and a step to the side."""
        eye, aim, fov = SEEN[name]
        eye = tuple(p + (q - p) * near for p, q in zip(eye, aim))
        return (when, (eye[0] + side, *eye[1:]), aim, fov, opened)

    def reads(when, name, near=0.0, side=0.0):
        """The same, while one reads the phone: only it is sharp."""
        when, eye, aim, fov, _ = still(when, name, near, side)
        return (when, eye, aim, fov, 0.0058, in_front(eye, aim))

    def stop(n, name, comes_, near=(0.0, 0.05, 0.09), start=None):
        """A thing, for as long as it is alone; and then its phone, until the line is over."""
        return [still((start or line[n]) + 0.15, name, near[0]), still(comes_ - 0.25, name, near[1]), reads(comes_ + 0.45, name, near[1]), reads(done[n] + 0.12, name, near[2])]
    way = camera(
        still(0.0, 'tap', 0.10, 0.02), still(hall - 0.35, 'tap', 0.0, 0.05), (hall + 0.9, (-1.75, 1.60, 3.30), (4.6, 1.12, 0.5), 48, 0.0), (done[1] + 0.35, (-1.45, 1.58, 3.15), (4.6, 1.10, 0.5), 48, 0.0),
        *stop(2, 'tap', opens - 0.55, (0.06, 0.10, 0.14)),
        *stop(3, 'table', tamano - 0.5)[:3], reads(arma - 0.55, 'table', 0.07), still(arma + 0.05, 'table', 0.05), still(probas - 0.75, 'table', 0.09, 0.10), reads(probas - 0.05, 'table', 0.10, 0.10), reads(done[3] + 0.12, 'table', 0.12, 0.10),
        *stop(4, 'light', tocas - 0.5), *stop(5, 'moto', dice - 0.5), *stop(6, 'night', pega - 0.6), *stop(7, 'letter', apunta - 0.5),
        *stop(8, 'chairs', hoy - 0.45)[:3], reads(done[9] + 0.12, 'chairs', 0.08),
        # Back, and only three lamps are left.
        (line[10] + 0.9, (14.2, 1.66, 4.35), (22.0, 1.15, 0.5), 50, 0.0), (done[10] + 0.25, (14.7, 1.64, 4.15), (22.0, 1.12, 0.5), 50, 0.0),
        *stop(11, 'slate', nombre - 0.45)[:3], reads(solo - 0.05, 'slate', 0.09), still(solo + 0.55, 'slate', 0.16, -0.02), still(done[11] + 0.9, 'slate', 0.24, -0.04),
        *stop(12, 'window', levanta - 1.35)[:3], reads(lejos + 0.10, 'window', 0.05), still(lejos + 0.75, 'window', 0.04), still(done[12] + 0.35, 'window', 0.14),
        *stop(13, 'bench', pedir - 0.5)[:3], reads(vos - 0.3, 'bench', 0.07), still(vos + 0.35, 'bench', 0.06), still(done[13] + 1.2, 'bench', 0.12),
    )
    laid = by('table', (0.15, 0.7665, 1.06), (0, 0, 0))[0]
    last_way = camera(
        reads(line[14] - 1.3, 'made'), reads(suelta - 0.45, 'made', 0.03), (suelta + 0.35, *SEEN['made'][:2], 44, 0.004, laid), (done[14] + 0.6, *(tuple(p) for p in by('table', (0.42, 1.34, 2.20), (0.10, 0.78, 0.98))), 44, 0.004, laid),
    )

    # --- What there is to see --------------------------------------------------------------------------------------------------------------------
    first = 0.55
    names = list(AT)
    lit_up = {name: hall + 0.12 + 0.15 * k for k, name in enumerate(names)}
    lit_up['tap'] = first
    three = {'slate': word('3-10', 'tres'), 'window': word('3-10', 'son'), 'bench': word('3-10', 'queremos')}
    goes_out = {name: line[10] - 0.55 + 0.11 * k for k, name in enumerate(names[:6])}
    seven = [solo + 0.05 + 0.23 * k for k in range(7)]
    pieces = [arma - 0.05 + 0.155 * k for k in range(12)]
    sun = levanta - 0.10
    beside = vos + 0.35
    fixed = done[2] - 0.6
    # A drop each 1.15 seconds, until the tap is mended.
    every, begins = 1.15, 0.05

    def bulb(name, now):
        level = grown(now, lit_up[name], 0.28)
        if name in three:
            # They wait, almost out, until it is said that there are three.
            level = level * (1 - grown(now, line[2] - 0.4, 0.8)) + grown(now, three[name], 0.35)
        elif name in goes_out:
            level *= 1 - grown(now, goes_out[name], 0.25)
        return level * (1 - 0.96 * grown(now, sun + 1.0, 3.0, travel))

    def lay_out(house, now, view):
        for name in names:
            near_ = max(0.0, 1 - abs(view['from'][0] - AT[name]) / 5.0)
            house.lit(name, bulb(name, now) * (0.55 + 0.45 * near_))
        house.assembled([lambda k, when=when: grown(when, pieces[k], 0.30, glide) for when in (now - one, now, now + one)])
        import things
        mended = now > fixed
        house.tap['drop'].hide_render = mended
        if not mended:
            things.drips(house.tap, now, every, begins)
        else:
            house.tap['water'].dials['age'].outputs[0].default_value = 9.0
        for step, when in enumerate((now - one, now, now + one)):
            house.fan['turns'].rotation_euler = (0, 9.0 * when, 0)
            house.fan['turns'].keyframe_insert('rotation_euler', frame=step)
            house.meter['wheel'].rotation_euler = (0, 0, 2.6 * when)
            house.meter['wheel'].keyframe_insert('rotation_euler', frame=step)
        house.night.light(1.1 * grown(now, word('3-06', 'mensaje') - 0.75, 0.25) * (1 - grown(now, done[6] + 0.3, 0.4)))
        foreign = now > comes - 0.1
        house.letters['escuela'].hide_render, house.letters['carta'].hide_render = foreign, not foreign
        for k, stroke in enumerate(house.slate['strokes']):
            part = grown(now, seven[k], 0.24, travel)
            stroke.hide_render, stroke.data.bevel_factor_end = part <= 0, part
        for k, glow in enumerate(house.others):
            glow.dials['lit'].outputs[0].default_value = 16 * grown(now, far + 0.10 * k, 0.35)
        down = grown(now, beside, 0.45)
        house.his.hide_render = now < beside
        house.his.location.z = 0.455 + 0.16 * (1 - down)

    def hold(house, now, view, level=1.0):
        part = low(now)
        house.hand.seen(part < 1)
        if part < 1:
            house.hand.held(*((view(now + step), HAND, 0.0, -0.010 - 0.26 * low(now + step), -4 + 3 * low(now + step), 4 + 26 * low(now + step)) for step in (-one, 0, one)))
            clip, seconds = playing(plays, now)
            house.hand.show(reel.picture(clip, seconds))
            house.hand.light(level)

    def by_night(house, now):
        view = way(now)
        # The night, until somebody lifts his sun; and then it is early.
        hour = 0.30 * grown(now, sun, 1.8, travel) + 0.32 * grown(now, sun + 1.4, done[12] - sun, travel) + 0.14 * grown(now, line[13], 6.0, travel)
        house.hour(hour)
        lay_out(house, now, view)
        house.laid.seen(False)
        house.served(False)
        hold(house, now, way, 0.95 + 0.25 * hour)

    def by_day(house, now):
        house.hour(1.0)
        lay_out(house, now, last_way(now))
        house.served(True)
        hold(house, now, last_way, 1.55)
        falls = grown(now, suelta - 0.05, 0.62, glide)
        house.laid.seen(now > suelta - 0.05)
        house.laid.it.rotation_euler = (math.radians(-90 + 0.5 + 55 * (1 - falls)), 0, math.radians(-16 + 10 * (1 - falls)))
        x, y, z = laid
        house.laid.it.location = (x + 0.05 * (1 - falls), -(z + 0.30 * (1 - falls)), y + 0.20 * (1 - falls))
        house.laid.show(reel.picture('home', 5.9))
        house.laid.light(0.9 * (1 - grown(now, suelta + 0.75, 0.5)))

    # --- The land ---------------------------------------------------------------------------------------------------------------------------------
    rises, last = line[15] - 0.75, end('0-web') + 2.6
    masaya, middle = (-0.246, 0.03, 0.188), (-0.18, 0.0, -0.27)
    land_view = camera((rises, around(masaya, 30, 47, 1.25), masaya, 36), (line[15] + 2.6, around(middle, 45, 50, 6.1), middle, 36), (last, around(middle, 42, 53, 6.35), middle, 36))

    def light_land(land, now):
        part = grown(now, line[15] - 0.35, 3.0, travel)
        land.wake(part)
        land.way.data.bevel_factor_end = part

    shots = [
        Shot('the corridor', 'house', 0.0, lambda now: way(now), by_night),
        Shot('the table', 'house', line[14] - 0.55, lambda now: last_way(now), by_day, fade=0.6),
        Shot('the land', 'land', rises, lambda now: land_view(now), light_land, fade=0.65),
    ]
    signs = [{'at': line[15] - 0.1, 'until': last, 'y': 0.135, 'wide': 0.62}]
    drops = [begins + every * k - 0.02 for k in range(1, 60) if begins + every * k < fixed]
    begun = {clip: since for since, clip, *_ in plays}
    taps = [begun[clip] + when for clip, when in (('open', 1.0), ('mend', 1.6), ('mend', 3.6), ('power', 0.6), ('power', 1.6), ('paper', 0.5), ('foreign', 0.8), ('interview', 1.6), ('interview', 4.7), ('english', 0.7))]
    cues = score({
        'first': first, 'drops': drops, 'hall': hall, 'bulbs': [lit_up[name] for name in names], 'two': line[2], 'moves': [done[n] + 0.15 for n in (1, 2, 3, 4, 5, 7)], 'taps': taps, 'boards': [moment + 0.22 for moment in pieces],
        'arrives': word('3-06', 'mensaje') - 0.75, 'words': [begun['english'] + 3.05 + 0.12 * k for k in range(5)], 'ten': line[10], 'out': list(goes_out.values()), 'three': list(three.values()), 'eleven': line[11], 'writes': seven, 'twelve': line[12], 'sun': sun,
        'far': far, 'lights': 26, 'thirteen': line[13], 'beside': beside, 'fourteen': line[14], 'lets go': suelta - 0.05, 'fifteen': line[15] - 0.2, 'goodbye': word('0-web', 'yavaya'), 'end': last,
    })
    captions = [(name, CAPTIONS[name], 0.26 if name == '3-15' else 0.232 if name == '0-web' else 0.135) for name in ORDER]
    return Film('casa', last, shots, voice, {'house': build_house, 'land': build_land}, captions, signs, cues)
