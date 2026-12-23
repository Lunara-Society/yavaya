"""«Tu puesto en Yavaya»: how one sells in it. A bicycle that nobody rides any more, against a wall at home; the same bicycle in a market
at dusk; and a walk from stall to stall, with the app's real screens on the counters, until it is day in front of the church and the
bicycle belongs to somebody else. Everything happens when Elena says it."""
import math
import os

import numpy as np

from stalls import COUNTER, FIRST, on, stand
from told import FPS, Film, Reel, Shot, Voice, around, camera, even, glide, grown, playing, travel

HERE = os.path.dirname(os.path.abspath(__file__))
ORDER = [f'2-{n:02d}' for n in range(1, 17)] + ['0-web']
GAPS = {'2-02': 0.75, '2-03': 1.25, '2-04': 0.9, '2-05': 0.7, '2-06': 0.9, '2-07': 0.95, '2-08': 0.9, '2-09': 0.95, '2-10': 0.95, '2-11': 1.0, '2-12': 0.95, '2-13': 0.95, '2-14': 1.0, '2-15': 1.5, '2-16': 0.8, '0-web': 1.4}
# What each stall sells, from the first on the left: left, right, left…
ROSA, PAGE, POT, ROXI, OWED, WISHED, NEIGHBOUR, MARVIN = 0, 5, 6, 7, 8, 9, 10, 11
SOLD = ('', 'fruit', 'pots', 'guitars', 'bread', 'fruit, half', 'pot, one', 'cloths', 'fruit, half', 'empty', 'bread', 'guitars', 'fruit', 'pots', 'cloths', 'fruit')
# The five things that Rosa sells: what, where on her stall (to the right, up, towards us), turned, how large, leaning.
HERS = (('bike', 0.0, 0.0, 1.07, 3, 1.0, 5), ('hammock', 0.04, 1.44, -0.12, 0, 0.80, 0), ('pot', -0.80, COUNTER, 0.22, 200, 0.58, 0), ('guitar', 0.72, 1.02, -0.26, 2, 0.98, 0), ('hat', 0.12, COUNTER, 0.34, 20, 1.0, 0))
# Where the lamp of each one hangs, and how strong it is.
LAMPS = ((0.05, 1.86, 1.30, 32), (0.02, 2.02, 0.10, 12), (-0.80, 1.93, 0.44, 11), (0.76, 1.98, 0.30, 11), (0.16, 1.88, 0.52, 9))
# A phone as it is: 78 millimetres wide. How far one holds it, and how much of the picture its light is.
PHONE, HAND = 0.078, 0.37
HOME_EYE, HOME_AIM, HOME_FOV = (0.06, 1.34, 4.3), (0.0, 0.95, 0.0), 47
CAPTIONS = {
    '2-01': 'En tu casa hay algo/que ya no *usás.*|Y para alguien/de tu pueblo,|es justo lo que/anda *buscando.*',
    '2-02': 'Así se vende/en *Yavaya.*|#Una #*foto.*|#Un #*precio.*|#Y #*listo.*',
    '2-03': 'Publicar/es *gratis.*|Podés tener *cinco*/anuncios a la vez,|sin pagar *nada.*',
    '2-04': 'Quien lo quiere/te escribe por *WhatsApp.*|El trato es/entre *ustedes.*|Yavaya *no* *toca*/tu dinero.',
    '2-05': 'Y no es una/lista *aburrida.*|El mercado/es una *calle,*|al caer la *tarde.*|Cada puesto es de una/*persona* *de* *verdad,*|que vende *hoy.*',
    '2-06': 'Tu puesto tiene/su *propia* *página,*|y un *código*/para imprimir|y pegar/en la *entrada.*',
    '2-07': '¿Querés que se/vea mejor? *Filmalo.*|La cámara te dice/*qué* *mostrar,*|*toma* por *toma.*',
    '2-08': 'O dejá que *Roxi*/lo presente,|en un *video* *corto*|para tu estado/de *WhatsApp.*',
    '2-09': '¿Vendés *fiado?*|La *libreta* se acuerda/de quién te debe,|y *cuánto.*|Solo *vos* la ves.',
    '2-10': '¿Buscás algo que/nadie vende *todavía?*|Dejalo *dicho,*|y te *avisamos*/cuando aparezca.',
    '2-11': '¿Tu vecina no usa/el teléfono?|Publicá por *ella.*|Aquí eso se llama/ser *padrino* *del* *barrio.*',
    '2-12': '¿Viste a alguien que/vende en otro lado?|Dejale su anuncio/*listo.*|Solo le falta/decir *que* *sí.*',
    '2-13': 'Y cuando se vayan/a encontrar,|que sea *de* *día,*|donde haya *gente,*|y que *alguien* *tuyo*/sepa dónde estás.|La aplicación te ayuda/a *avisarle.*',
    '2-14': 'Al final, un *código*/entre los dos teléfonos|prueba que el trato/*se* *cumplió.*',
    '2-15': 'Y cuando alguien vende,|su pueblo *se* *enciende*/en el mapa.',
    '2-16': '#Encendé/#*el* #*tuyo.*',
    '0-web': 'La aplicación llega pronto/a *Google* *Play.*|Mientras tanto, podés/entrar *gratis* en|#*yavaya.lat*{3}',
}


def build_room(folder, scene):
    from glass import Slab
    from goods import placed
    from room import Room
    room = Room()
    placed('bike', 0.0, 0.33, 0.0, 3, 1.0, 5)
    room.hand = Slab('hand', PHONE)
    for light in (room.ray, room.fill, room.back):
        room.hand.spared(light)
    scene.view_settings.view_transform, scene.view_settings.look, scene.view_settings.exposure = 'AgX', 'AgX - Medium High Contrast', 0.3
    return room


def build_market(folder, scene):
    from glass import Slab
    from goods import placed
    from market import Market
    from stuff import lamp, place
    market = Market(8, goods=[(name, ROSA, *where) for name, *where in HERS] + [('guitar', WISHED, 0.05, 1.02, -0.26, -3, 0.98)], sold=SOLD, hung={WISHED: 0.66, MARVIN: 0.78, NEIGHBOUR: 0.40})
    market.found = market.goods[-1]
    market.hers = [market.bulb(f'hers {k}', ROSA, x, y, z, power) for k, (x, y, z, power) in enumerate(LAMPS)]
    market.paper(os.path.join(HERE, 'goods', 'poster.jpg'), PAGE, 0.42, 1.30, -0.415, 0.30)
    market.book(os.path.join(HERE, 'goods', 'notebook.jpg'), OWED, 0.115, 0.42, 7)
    # Some of what she sells, beside the phone.
    for x, z, kind, turn in ((0.262, 0.330, 1, 20), (0.215, 0.235, 1, 80), (0.318, 0.215, 3, 140), (0.545, 0.300, 3, 60)):
        market.put(market.fruit[kind], PAGE, x, COUNTER + 0.055, z, turn)
    # The bicycle once more, where they met; nobody sees it before.
    market.sold = placed('bike', 0.30, -29.0, 0.0, 14, 1.0, 0)
    # What the lamps of the street give to whoever stands in it: the bicycle is what is looked at first.
    market.glow = lamp('street', place(as_at_home(-1.5, 2.5, 2.9)), place(as_at_home(0.0, 0.5, 0.33)), (1.3, 1.3), 0, (1.0, 0.80, 0.56))
    market.hand, market.other = Slab('hand', PHONE), Slab('other', PHONE)
    market.hand.spared(market.glow)
    market.phones = {}
    for i, (x, z) in STANDS.items():
        market.phones[i] = slab = Slab(f'phone {i}', PHONE)
        px, pz = on(i, x, z)
        slab.stand(px, pz, stand(i)[2], COUNTER, 12)
    market.spared(market.hand, market.other, *market.phones.values())
    # The empty stall has only the moon, until somebody lights it.
    market.moon = lamp('moon on it', place(spot(WISHED, 1.2, 3.3, 3.4)), place(spot(WISHED, 0.0, 1.0, 0.0)), (0.9, 0.9), 0, (0.42, 0.58, 1.0))
    market.phones[WISHED].spared(market.moon)
    scene.view_settings.view_transform, scene.view_settings.look, scene.view_settings.exposure = 'AgX', 'AgX - Medium High Contrast', 0.7
    return market


def build_land(folder, scene):
    from land import Land
    land = Land(os.path.join(folder, 'relief'))
    land.way = land.road()
    scene.view_settings.view_transform, scene.view_settings.look, scene.view_settings.exposure = 'AgX', 'AgX - Medium High Contrast', 0.6
    return land


# Where the phone stands on each counter where there is one: to the right, and towards us.
STANDS = {PAGE: (0.40, 0.42), ROXI: (0.0, 0.40), OWED: (0.34, 0.38), WISHED: (0.0, 0.40), NEIGHBOUR: (0.17, 0.44), MARVIN: (0.02, 0.40)}


def near(i, side=0.0, far=HAND, high=0.05, low=0.010):
    """In front of the phone of a stall: from which side, in degrees, how far, and how much higher than it."""
    x, z = on(i, *STANDS[i])
    turn = math.radians(stand(i)[2] + side)
    return (x + math.sin(turn) * far, COUNTER + 0.115 + high, z + math.cos(turn) * far), (x, COUNTER + 0.076 + low, z)


def spot(i, x, y, z):
    px, pz = on(i, x, z)
    return px, y, pz


# What is seen of a stall before its phone: from where, and what (to the right, up, towards us).
BOOK = ((0.115, 1.285, 0.760), (0.060, 0.905, 0.425))
EMPTY = ((-0.30, 1.38, 2.45), (0.02, 1.22, 0.0))
BREAD = ((0.06, 1.42, 1.180), (-0.17, 1.020, 0.140))
GUITARS = ((-0.35, 1.46, 2.05), (0.05, 1.40, -0.20))


def in_front(eye, aim, far=HAND):
    """Where the hand holds the phone, for who stands at `eye` and looks at `aim`: that is what is sharp then."""
    way = np.subtract(aim, eye)
    return tuple(np.add(eye, way / np.linalg.norm(way) * far))


def as_at_home(x, y, z):
    """A place of the corridor, on Rosa's stall: her counter is where the wall was."""
    return spot(ROSA, x, y, z + 0.74)


# The music is a son, as the marimba plays it in Masaya: six short beats in each bar, and the left hand on the first and the fourth.
BEAT = 0.205
CHORDS = {'c': (60, 64, 67, 72, 76), 'f': (60, 65, 69, 72, 77), 'g7': (59, 65, 67, 71, 77), 'am': (60, 64, 69, 72, 76), 'dm': (62, 65, 69, 74, 77), 'g': (59, 62, 67, 71, 74)}
BASS = {'c': (48, 43), 'f': (41, 48), 'g7': (43, 50), 'am': (45, 52), 'dm': (50, 45), 'g': (43, 50)}
# Which bar of its chord the right hand strikes on each of the six beats; None is a silence. The second one leans on 1, 3 and 5.
FIGURES = ((2, None, 3, 4, None, 3), (4, None, 3, None, 2, None), (1, 2, 3, None, 4, 3), (4, None, 2, 3, None, None))
SON = ('c', 'g7', 'g7', 'c', 'c', 'f', 'g7', 'c', 'am', 'dm', 'g7', 'c')


def score(at):
    """What is heard under Elena: a day that goes by, a click, five lamps, the son of the market; a guitar when there is a guitar, bells
    when it is day, and at the end all the towns, one after the other."""
    chance = np.random.default_rng(27)
    cues = []

    def bar(moment, note, loud=-12.0, side=0.0, long=1.2, **more):
        cues.append({'at': moment + float(chance.normal(0, 0.004)), 'play': 'marimba', 'note': note, 'loud': loud + float(chance.normal(0, 0.8)), 'side': side, 'long': long, 'room': 0.35, 'hall': 0.40, **more})

    def thing(moment, play, loud, **more):
        cues.append({'at': moment, 'play': play, 'loud': loud, 'room': 0.25, 'hall': 0.12, 'over': True, **more})

    def held(moment, seconds, notes, loud=-10.0, bright=1700):
        cues.append({'at': moment, 'play': 'strings', 'notes': notes, 'seconds': seconds, 'loud': loud, 'bright': bright, 'hall': 0.7})

    def rolls(moment, notes, seconds=1.8, loud=-11.0):
        for k, note in enumerate(notes):
            cues.append({'at': moment, 'play': 'roll', 'note': note, 'seconds': seconds, 'loud': loud, 'side': (-0.35, 0.35, 0.0, 0.2)[k % 4], 'hall': 0.6})

    def runs(moment, notes, each=0.055, loud=-15.0, from_=-0.5, to=0.5):
        """From one stall to the next: the mallets run over the bars, up or down."""
        for k, note in enumerate(notes):
            bar(moment + each * k, note, loud + 0.4 * k, from_ + (to - from_) * k / max(1, len(notes) - 1), 0.9)

    def son(start, end, loud=-14.5, thin=False, first=0):
        """The son goes on from bar to bar; `thin` is only one hand."""
        moment, k = start, first
        while moment + BEAT * 5 < end:
            chord, figure = SON[k % len(SON)], FIGURES[(k + k // 4) % 4]
            for i, which in enumerate(figure):
                if which is not None and not (thin and i in (2, 5)):
                    note = CHORDS[chord][which]
                    lean = 2.2 if i in ((0, 3) if k % 4 != 1 else (0, 2, 4)) else 0
                    bar(moment + BEAT * i, note, loud + lean, 0.30 * math.sin(i * 1.1 + k), 0.95)
                    if not thin and i in (0, 3):
                        bar(moment + BEAT * i + 0.004, note - (9 if chord in ('am', 'dm') else 8 if which in (4, 1) else 5), loud - 3.0, -0.25, 0.95)
            for i, low in zip((0, 3), BASS[chord]):
                bar(moment + BEAT * i, low, loud + (3.2 if i == 0 else 1.4), -0.1, 1.6)
            if k % 2 == 0:
                held(moment, BEAT * 12 + 0.3, (BASS[chord][0], *CHORDS[chord][:3]), loud + 0.5, 1300)
            moment, k = moment + BEAT * 6, k + 1
        return moment, k

    # At home: each day that goes over the bicycle is a note, lower and later than the one before; then it stops, and a bird sings.
    held(0.2, at['rests'] + 0.8, (45, 52, 57, 60, 64), -11, 1300)
    for k, moment in enumerate(at['days']):
        bar(moment, (76, 72, 69, 64)[k % 4], -13.5, (-0.6, -0.2, 0.2, 0.6)[k % 4], 1.6)
        bar(moment + 0.03, (64, 60, 57, 52)[k % 4], -16.0, (-0.6, -0.2, 0.2, 0.6)[k % 4], 1.6)
    thing(at['rests'] + 0.25, 'bird', -21, seed=3, side=0.6, hall=0.5)
    thing(at['rests'] + 1.35, 'bird', -24, seed=8, side=-0.5, hall=0.6)
    held(at['rests'] + 0.4, at['photo'] - at['rests'] + 0.6, (41, 53, 57, 60, 65), -11)
    # A photo, a price, and there it is.
    thing(at['photo'], 'touch', -9)
    thing(at['photo'] + 0.12, 'shutter', -3, room=0.35)
    bar(at['photo'] + 0.14, 72, -10, 0.0, 1.3)
    for k in range(4):
        thing(at['price'] + 0.15 * k, 'touch', -15 + float(chance.normal(0, 1)))
    bar(at['price'] + 0.30, 76, -10, 0.0, 1.3)
    thing(at['listed'], 'touch', -7)
    runs(at['listed'] + 0.10, (60, 64, 67, 72, 76, 79, 84), 0.05, -13)
    held(at['listed'] + 0.1, 2.6, (48, 55, 60, 64, 72), -7, 2300)
    # Her five lamps.
    thing(at['market'] - 0.2, 'crickets', -23, seconds=at['four'] - at['market'] + 2.0, side=-0.4, hall=0.8)
    for k, moment in enumerate(at['lamps']):
        thing(moment, 'switch', -7, side=(0.0, 0.0, -0.5, 0.5, 0.1)[k])
        bar(moment + 0.02, (60, 64, 67, 72, 76)[k], -8.5 + 0.4 * k, (0.0, 0.0, -0.5, 0.5, 0.1)[k], 1.4)
    held(at['lamps'][0], at['four'] - at['lamps'][0], (48, 55, 60, 64), -11)
    rolls(at['lamps'][-1] + 0.5, (55, 64, 72), 1.4, -13)
    # The son of the market, first with one hand, and with both once the whole street has light.
    now_, bars = son(at['four'], at['falls'] - 0.2, -16.5, thin=True)
    thing(at['writes'], 'touch', -7)
    thing(at['opens'], 'touch', -7)
    cues.append({'at': at['falls'] + 0.15, 'play': 'swell', 'seconds': 1.2, 'note': 36, 'loud': -9, 'room': 0})
    for k in range(9):
        thing(at['falls'] + 0.15 + 0.17 * k, 'switch', -12 - 1.3 * k, side=0.6 * (-1) ** k, room=0.3, hall=0.1 + 0.07 * k)
    runs(at['falls'] + 0.15, (55, 60, 64, 67, 72, 76, 79, 84, 88), 0.10, -13)
    held(at['falls'] + 0.2, 3.6, (36, 48, 55, 64, 67, 72), -6, 2500)
    now_, bars = son(now_, at['ten'] - 0.7, -14.0, first=bars)
    # From one stall to the next.
    for k, (leaves, comes) in enumerate(at['moves']):
        thing((leaves + comes) / 2 + 0.05, 'blade', -31, seconds=0.45, side=0.5 * (-1) ** k, hall=0.4)
        runs(comes - 0.42, ((60, 64, 67, 72, 76), (79, 76, 72, 67, 64), (57, 60, 64, 69, 72), (77, 74, 71, 67, 65))[k % 4], 0.06, -16.5, -0.5 * (-1) ** k, 0.5 * (-1) ** k)
    for moment in at['taps']:
        thing(moment, 'touch', -8)
    for moment, letters, pace in at['typed']:
        for k in range(letters):
            thing(moment + pace * k + float(chance.normal(0, 0.010)), 'touch', -19 + float(chance.normal(0, 1.4)), room=0.15)
    # The empty stall: nobody plays. And then there is a guitar.
    held(at['ten'] - 0.5, at['appears'] - at['ten'] + 0.6, (45, 52, 57, 64), -13, 1100)
    for k, moment in enumerate(np.arange(at['ten'] + 0.1, at['appears'] - 0.5, 1.24)):
        bar(float(moment), (69, 64, 60, 64)[k % 4], -17.5, 0.0, 1.5)
    thing(at['appears'], 'switch', -5)
    thing(at['appears'] - 0.12, 'buzz', -11, times=2, side=0.1)
    cues.append({'at': at['appears'] + 0.10, 'play': 'guitar', 'notes': (48, 55, 60, 64, 67, 72), 'apart': 0.034, 'seconds': 3.4, 'loud': -1.5, 'room': 0.35, 'hall': 0.35, 'over': True})
    now_, bars = son(at['eleven'] + 0.1, at['thirteen'] + 0.2, -14.5, first=0)
    # It is day.
    held(at['thirteen'], at['dawns'] - at['thirteen'] + 1.2, (43, 50, 59, 62, 67), -11)
    for k, moment in enumerate((at['dawns'] + 0.75, at['dawns'] + 2.55, at['dawns'] + 4.35)):
        thing(moment, 'bell', -15 - 1.5 * k, note=(60, 57, 60)[k], seconds=5.0, side=(-0.35, 0.35, -0.35)[k], room=0.1, hall=0.85)
    for k, wait in enumerate((0.5, 1.3, 2.2, 3.7, 5.0, 6.4)):
        thing(at['dawns'] + wait, 'bird', -23 - (k % 3), seed=11 + k, side=(-0.7, 0.6, 0.1, -0.4, 0.8, -0.8)[k], hall=0.5)
    held(at['dawns'] + 1.1, at['fourteen'] - at['dawns'] - 0.4, (48, 55, 60, 64, 67), -10, 2100)
    son(at['dawns'] + 1.6, at['fourteen'] - 0.4, -17.0, thin=True, first=3)
    # Two phones, one code, and it is done.
    for side in (-1, 1):
        thing(at['fourteen'] + 0.35, 'blade', -30, seconds=0.5, side=0.7 * side, hall=0.4)
    held(at['fourteen'], at['proves'] - at['fourteen'] + 0.2, (41, 53, 60, 65, 69), -11)
    for k, moment in enumerate(np.linspace(at['fourteen'] + 0.8, at['proves'] - 0.5, 5)):
        bar(float(moment), (65, 69, 72, 77, 81)[k], -14 + 0.6 * k, -0.4 + 0.2 * k, 1.1)
    thing(at['proves'] + 0.02, 'seat', -5, weight=0.8)
    held(at['proves'] + 0.05, 2.8, (36, 48, 55, 64, 67, 76), -5.5, 2600)
    rolls(at['proves'] + 0.05, (48, 64, 72, 76), 1.6, -10.5)
    # Up, over the roofs, and there is the map.
    thing(at['rises'], 'crickets', -25, seconds=at['sixteen'] - at['rises'], side=0.4, hall=0.9)
    held(at['rises'], at['lights'] - at['rises'] + 0.8, (45, 52, 57, 60, 64), -10)
    for k, note in enumerate((57, 60, 64, 67, 69, 72, 76)):
        bar(at['rises'] + 0.24 * k, note, -15 + 0.4 * k, -0.6 + 0.2 * k, 1.2)
    thing(at['lights'], 'switch', -9, hall=0.4)
    rolls(at['lights'], (60, 69, 76), 1.5, -11)
    cues += [{'at': at['sixteen'] + 0.15, 'play': 'swell', 'seconds': 1.0, 'note': 36, 'loud': -8, 'room': 0}]
    held(at['sixteen'] + 0.1, 4.2, (36, 48, 55, 64, 67, 72), -5, 2600)
    for k in range(15):
        bar(at['sixteen'] + 0.25 + 0.19 * k, (60, 64, 67, 72, 74, 76, 79, 76, 79, 84, 81, 84, 88, 86, 91)[k], -13.5, -0.8 + 1.6 * k / 14, 1.0)
    son(at['sixteen'] + 3.2, at['goodbye'] - 0.3, -16.5, thin=True, first=3)
    held(at['goodbye'], at['end'] - at['goodbye'] - 1.4, (36, 48, 55, 60, 64, 72), -7, 2200)
    for k, note in enumerate((48, 60, 64, 67, 72)):
        bar(at['goodbye'] + 0.09 * k, note, -8 - k, -0.4 + 0.2 * k, 1.8)
    bar(at['end'] - 2.1, 84, -12, 0.2, 1.6)
    return cues


def film(folder):
    voice = Voice(os.path.join(folder, 'said.json'), ORDER, first=1.5, gaps=GAPS)
    reel = Reel(os.path.join(folder, 'clips'))
    at, end, word = voice.start, voice.end, voice.word
    one = 1 / FPS

    def in_hand(slab, view, now, pose):
        """The phone that whoever looks has in the hand: `pose` says, at a moment, how far, to the right, up, turned and leaning."""
        slab.held(*((view(now + step), *pose(now + step)) for step in (-one, 0, one)))

    def shown(slab, now, plays, level=1.0):
        clip, seconds = playing(plays, now)
        slab.show(reel.picture(clip, seconds))
        slab.light(level)

    def raised(*times):
        """How far below the picture the hand is: 1 out of it, 0 where one reads. `times` are when it comes, and when it goes, again and again."""
        def low(now):
            part = 1.0
            for come, go in zip(times[::2], times[1::2]):
                part = min(part, 1 - grown(now, come, 0.75) if now < go else grown(now, go, 0.6, travel))
            return part
        return low

    # --- The corridor -------------------------------------------------------------------------------------------------------------------
    one_, two, three = at['2-01'], at['2-02'], at['2-03']
    rests = word('2-01', 'justo') + 0.2

    def day(now):
        """Days go by over the bicycle, one after the other, slower and slower, until one of them stops on it."""
        return 3.55 * glide(even(now / rests)) ** 0.9 if now < rests else 3.55 + 0.012 * (now - rests)
    photo, priced, listed = word('2-02', 'foto'), word('2-02', 'un'), word('2-02', 'listo')
    home = camera(
        (0.0, (0.10, 1.40, 4.75), (0.0, 0.98, 0.0), HOME_FOV), (rests, (0.07, 1.35, 4.38), HOME_AIM, HOME_FOV), (two - 0.2, HOME_EYE, HOME_AIM, HOME_FOV, 0.001, HOME_AIM),
        (two + 0.6, HOME_EYE, HOME_AIM, HOME_FOV, 0.0062, in_front(HOME_EYE, HOME_AIM)), (listed + 0.7, HOME_EYE, HOME_AIM, HOME_FOV, 0.0062, in_front(HOME_EYE, HOME_AIM)), (listed + 1.35, HOME_EYE, HOME_AIM, HOME_FOV, 0.001, HOME_AIM), (three + 1.0, HOME_EYE, HOME_AIM, HOME_FOV),
    )
    seller = raised(two - 0.15, listed + 0.75)

    def sell(room, now):
        room.day(day(now) % 1)
        held = seller(now)
        room.hand.seen(held < 1)
        if held < 1:
            in_hand(room.hand, home, now, lambda when: (HAND, 0.0, -0.010 - 0.26 * seller(when), -5 + 3 * seller(when), 4 + 26 * seller(when)))
            shown(room.hand, now, [(photo - 2.35, 'sell')], 1.25)

    # --- The market ----------------------------------------------------------------------------------------------------------------------
    four, five, six, seven, eight, nine, ten = (at[f'2-{n:02d}'] for n in range(4, 11))
    eleven, twelve, thirteen, fourteen, fifteen = (at[f'2-{n:02d}'] for n in range(11, 16))
    arrives = three - 0.80
    writes, walks, falls = word('2-04', 'whatsapp'), word('2-05', 'mercado'), word('2-05', 'al')
    lit_up = [word('2-03', 'publicar') + 0.05] + [word('2-03', 'cinco') - 0.05 + 0.36 * k for k in range(4)]
    prints, pins = word('2-06', 'código'), word('2-06', 'pegar')
    appears = word('2-10', 'aparezca')
    dawns, meets, proves = word('2-13', 'que') - 0.15, word('2-14', 'entre'), word('2-14', 'trato')
    before_church, church = (0.0, 1.50, -20.9), (0.05, 3.15, -40.0)
    paper = spot(PAGE, 0.42, 1.485, -0.41)
    pot = spot(POT, -0.03, 1.17, -0.06)
    filming = [(pot[0] + dx, y, pot[2] + dz) for dx, y, dz in ((0.70, 1.33, 1.02), (0.64, 1.31, 0.94), (0.46, 1.24, 0.70), (0.54, 1.29, 0.90))]

    def stop(line, i, leaves=None, reads=None, sides=(-13, -6), fars=(0.420, 0.378)):
        """In front of the phone of a stall while a line is said: from `reads` on, or since the line begins; and while it lasts one comes a
        little nearer."""
        inward = 1 if i % 2 == 0 else -1
        return [(reads or at[line] + 0.22, *near(i, inward * sides[0], fars[0]), 40, 0.006), (leaves or end(line) + 0.12, *near(i, inward * sides[1], fars[1]), 40, 0.006)]

    def first(line, i, until, eye, aim, fov=42, opened=0.004, nearer=0.06):
        """What a stall is about is seen before its phone: from where, what, and until when."""
        a, b = spot(i, *eye), spot(i, *aim)
        return [(at[line] + 0.22, a, b, fov, opened), (until, tuple(p + (q - p) * nearer for p, q in zip(a, b)), b, fov, opened)]

    def between(line, a, b):
        """Out into the street, and on to where the next line is said."""
        before = end(ORDER[ORDER.index(line) - 1]) + 0.12
        return [((before + at[line] + 0.22) / 2, (0.10 * (a[0] + b[0]), 1.30, a[2] * 0.72 + b[2] * 0.28), (0.15 * a[0] + 0.40 * b[0], 1.04, b[2] - 0.9), 44, 0.002)]

    def held(when, eye, aim, fov, far=HAND):
        """Whoever looks has the phone in the hand, and reads it."""
        return (when, eye, aim, fov, 0.0058, in_front(eye, aim, far))
    stall_eye, stall_aim = as_at_home(0.20, 1.50, 2.75), as_at_home(0.03, 1.14, 0.0)
    street = ((0.36, 1.54, 0.55), (-0.02, 1.36, -9.0))
    found = spot(WISHED, 0.08, 1.42, 2.26)
    way = camera(
        # The bicycle, in the same place of the picture where it was at home; and nearer to her stall as its lamps come on.
        (arrives, as_at_home(*HOME_EYE), as_at_home(*HOME_AIM), HOME_FOV), (three + 0.35, as_at_home(*HOME_EYE), as_at_home(*HOME_AIM), HOME_FOV), (end('2-03') - 0.4, as_at_home(0.16, 1.50, 3.05), as_at_home(0.02, 1.16, 0.0), HOME_FOV),
        held(four + 0.6, stall_eye, stall_aim, 45), held(word('2-04', 'el') - 0.05, stall_eye, stall_aim, 45), (word('2-04', 'el') + 0.6, stall_eye, stall_aim, 45, 0.002), (end('2-04') + 0.1, as_at_home(0.30, 1.52, 2.60), as_at_home(0.03, 1.13, 0.0), 45, 0.002),
        # The street itself.
        held(five + 0.75, *street, 44), held(falls - 0.15, (0.33, 1.54, 0.42), street[1], 44), (falls + 0.55, (0.20, 1.66, 0.05), (0.0, 1.55, -10.0), 46),
        (word('2-05', 'cada') - 0.2, (0.05, 1.72, -1.30), (0.0, 1.40, -11.0), 46), (word('2-05', 'persona'), (-0.10, 1.52, -4.70), (-0.75, 1.22, -9.6), 46), (word('2-05', 'verdad') + 0.2, (0.05, 1.46, -6.60), (1.0, 1.20, -10.6), 46),
        *stop('2-06', PAGE, prints - 0.10), (prints + 0.75, spot(PAGE, 0.47, 1.52, 1.02), paper, 40, 0.004), (end('2-06') + 0.12, spot(PAGE, 0.42, 1.51, 0.90), paper, 40, 0.004),
        # A pot is filmed: one step nearer when it says so.
        *between('2-07', spot(PAGE, 0.42, 1.51, 0.90), filming[0]), held(seven + 0.35, filming[0], pot, 42), held(word('2-07', 'toma') - 0.05, filming[1], pot, 42), held(word('2-07', 'toma') + 0.45, filming[2], pot, 42),
        held(word('2-07', 'toma', 1) - 0.05, filming[2], pot, 42), held(word('2-07', 'toma', 1) + 0.40, filming[3], pot, 42), held(end('2-07') + 0.12, filming[3], pot, 42),
        *between('2-08', filming[3], near(ROXI, 14, 0.62)[0]), (eight + 0.22, *near(ROXI, 16, 0.62, 0.10, 0.04), 40, 0.006), (word('2-08', 'presente'), *near(ROXI, 10, 0.43), 40, 0.006), (end('2-08') + 0.12, *near(ROXI, 6, 0.385), 40, 0.006),
        # Who sells on credit has it on paper; then on the phone.
        *between('2-09', near(ROXI)[0], spot(OWED, *BOOK[0])), *first('2-09', OWED, word('2-09', 'fiado', end=True) + 0.10, *BOOK, 40, 0.0045), *stop('2-09', OWED, reads=word('2-09', 'libreta', end=True)),
        # A stall that is empty, and somebody who waits for a guitar.
        *between('2-10', near(OWED)[0], spot(WISHED, *EMPTY[0])), *first('2-10', WISHED, word('2-10', 'vende'), *EMPTY, 44, 0.0), *stop('2-10', WISHED, appears - 0.45, word('2-10', 'dejalo') - 0.05),
        (appears + 0.55, spot(WISHED, 0.10, 1.42, 2.36), spot(WISHED, 0.03, 1.42, -0.2), 42, 0.0), (end('2-10') + 0.25, found, spot(WISHED, 0.03, 1.42, -0.2), 42, 0.0),
        # The bread of somebody who has no phone.
        *between('2-11', found, spot(NEIGHBOUR, *BREAD[0])), *first('2-11', NEIGHBOUR, word('2-11', 'teléfono'), *BREAD), *stop('2-11', NEIGHBOUR, reads=word('2-11', 'ella')),
        # Marvin's guitars, which are sold somewhere else.
        *between('2-12', near(NEIGHBOUR)[0], spot(MARVIN, *GUITARS[0])), *first('2-12', MARVIN, word('2-12', 'otro'), *GUITARS, 44, 0.002), *stop('2-12', MARVIN, reads=word('2-12', 'dejale') + 0.1),
        # In front of the church, by day.
        held(thirteen + 0.55, before_church, church, 42), held(fourteen - 0.35, (0.0, 1.50, -21.4), church, 42), held(fourteen + 0.9, (0.0, 1.50, -21.5), church, 42, 0.475), held(end('2-14') + 0.15, (0.0, 1.50, -21.7), church, 42, 0.475),
        (end('2-14') + 0.85, (0.02, 1.62, -21.7), (0.10, 1.9, -38.0), 42, 0.001),
        (fifteen + 1.3, (0.0, 21.0, -12.0), (0.0, 0.0, -27.5), 44),
    )
    buyer = raised(four - 0.15, word('2-04', 'el') - 0.1, five - 0.15, falls - 0.15, seven - 0.25, end('2-07') + 0.02, thirteen - 0.05, fourteen - 0.35)
    plays = [(writes - 3.5, 'ad'), (word('2-04', 'yavaya'), 'list', 0), (walks - 3.35, 'list'), (seven - 0.8, 'film', 0), (word('2-07', 'filmalo') - 0.45, 'film'), (word('2-07', 'toma'), 'film', 1.0, 4.30), (word('2-07', 'toma', 1), 'film', 1.0, 8.30),
             (end('2-07') + 1, 'meet', 0), (dawns - 0.35, 'meet', 1.0, 0.30), (word('2-13', 'donde') + 0.0, 'meet', 1.0, 2.0), (word('2-13', 'la'), 'meet', 0, 4.3), (word('2-13', 'avisarle') - 0.35, 'meet', 1.0, 4.3)]
    counters = {
        PAGE: [(six - 0.6, 'stall')], ROXI: [(eight - 0.95, 'present')], OWED: [(word('2-09', 'libreta') - 0.35, 'notebook')], MARVIN: [(word('2-12', 'dejale') - 0.75, 'bring')], NEIGHBOUR: [(word('2-11', 'publicá') - 0.75, 'godparent')],
        WISHED: [(word('2-10', 'nadie') + 0.75, 'wanted'), (word('2-10', 'nadie') + 2.4, 'wanted', 0, 1.65), (word('2-10', 'dicho') - 0.25, 'wanted', 1.0, 1.65), (appears - 0.1, 'found', 0)],
    }

    def together(now):
        """How far apart the two phones still are: 1 out of the picture, 0 side by side."""
        return 1 - grown(now, fourteen - 0.25, 1.35) + grown(now, end('2-14') + 0.15, 0.7, travel)

    def go_by(market, now):
        view = way(now)
        # Her five lamps, and then all the others: as many as there are, from here to the church.
        for k, bulb in enumerate(market.hers):
            market.lit(bulb, grown(now, lit_up[k], 0.35) * (1 - 0.97 * morning(now)))
        for i in range(16):
            level = grown(now, falls + 0.15 + 0.085 * i, 0.45)
            if i == ROSA:
                level = 0.0
            if i == WISHED:
                level = grown(now, appears - 0.05, 0.30)
            market.lit(i, level * (1 - 0.985 * morning(now)))
        market.hour(morning(now))
        market.moon.data.energy = 34 * (1 - grown(now, appears - 0.05, 0.30)) * (1 - morning(now))
        market.glow.data.energy = 46 * grown(now, lit_up[0], 0.5) * (1 - morning(now))
        market.found.hide_render, market.sold.hide_render = now < appears - 0.05, now < dawns + 0.6
        # The phones that wait on the counters: only those that are near have something new to show.
        for i, slab in market.phones.items():
            near_ = abs(slab.it.location.y + view['from'][2]) < 6.5
            slab.seen(near_)
            if near_:
                shown(slab, now, counters[i], 0.95)
        low = buyer(now)
        both = now > fourteen - 0.3
        market.hand.seen(low < 1 or both and together(now) < 1)
        market.other.seen(both and together(now) < 1)
        level = 0.95 + 0.75 * morning(now)
        if both:
            side = lambda which: lambda when: (0.475, which * (0.0425 + 0.13 * max(0.0, together(when))), -0.012 - 0.03 * max(0.0, together(when)), -which * (5 + 40 * max(0.0, together(when))), 3)
            in_hand(market.hand, way, now, side(-1))
            in_hand(market.other, way, now, side(1))
            shown(market.hand, now, [(proves - 5.0, 'code')], level)
            shown(market.other, now, [(proves - 3.0, 'scan')], level)
        elif low < 1:
            in_hand(market.hand, way, now, lambda when: (HAND, 0.0, -0.010 - 0.26 * buyer(when), 5 - 3 * buyer(when), 4 + 26 * buyer(when)))
            shown(market.hand, now, plays, level)

    def morning(now):
        """The hour: dusk, the middle of the morning when they meet, and dusk again as we leave."""
        return grown(now, dawns, 1.7, travel) - grown(now, end('2-14') + 0.6, 1.5, travel)

    # --- The land ------------------------------------------------------------------------------------------------------------------------
    sixteen, last = at['2-16'], end('0-web') + 2.6
    lights = word('2-15', 'enciende')
    rises = fifteen + 0.75
    masaya, middle = (-0.246, 0.03, 0.188), (-0.18, 0.0, -0.27)
    land_view = camera(
        (rises, around(masaya, 24, 62, 0.95), masaya, 36), (lights + 0.4, around(masaya, 28, 50, 1.02), masaya, 36), (sixteen + 0.1, around(masaya, 30, 47, 1.25), masaya, 36),
        (sixteen + 2.8, around(middle, 45, 50, 6.1), middle, 36), (last, around(middle, 42, 53, 6.35), middle, 36),
    )

    def light_land(land, now):
        part = grown(now, sixteen + 0.15, 3.0, travel)
        land.wake(part)
        land.lit('Masaya', max(grown(now, lights - 0.05, 0.9), part))
        land.way.data.bevel_factor_end = part

    shots = [
        Shot('the bicycle at home', 'room', 0.0, lambda now: home(now), sell),
        Shot('the market', 'market', arrives, lambda now: way(now), go_by, fade=0.55),
        Shot('the land', 'land', rises, lambda now: land_view(now), light_land, fade=0.65),
    ]
    signs = [{'at': at['0-web'] - 0.5, 'until': last, 'y': 0.135, 'wide': 0.62}]
    # --- What is heard ------------------------------------------------------------------------------------------------------------------
    steps = [n / 200 for n in range(1, round(rests * 200))]
    days = [now for before, now in zip(steps, steps[1:]) if int(day(now)) > int(day(before))]
    gone = lambda line: end(ORDER[ORDER.index(line) - 1]) + 0.12
    typed = [(play + when, letters, pace) for play, when, letters, pace in (
        (counters[OWED][0][0], 4.7, 3, 0.17), (counters[WISHED][0][0], 0.4, 8, 0.10), (counters[NEIGHBOUR][0][0], 2.3, 10, 0.11), (counters[NEIGHBOUR][0][0], 3.8, 9, 0.08), (dawns - 0.35 - 0.30, 0.4, 15, 0.075), (word('2-13', 'donde') - 2.0, 2.1, 19, 0.075))]
    taps = [play + when for play, when in ((counters[ROXI][0][0], 0.5), (counters[ROXI][0][0], 3.2), (counters[OWED][0][0], 1.6), (counters[OWED][0][0], 3.6), (counters[OWED][0][0], 5.7), (word('2-07', 'filmalo') - 0.45, 0.4), (word('2-10', 'dicho') - 0.25 - 1.65, 1.9), (word('2-13', 'avisarle') - 0.35 - 4.3, 4.6))]
    cues = score({
        'rests': rests, 'days': [0.35, *days], 'photo': photo, 'price': photo - 2.35 + 3.25, 'listed': photo - 2.35 + 4.6, 'market': arrives, 'lamps': lit_up, 'four': four, 'writes': writes + 0.1, 'opens': walks + 0.15, 'falls': falls, 'ten': ten,
        'moves': [(gone(line), at[line] + 0.22) for line in ('2-06', '2-07', '2-08', '2-09', '2-10', '2-11', '2-12')], 'taps': taps, 'typed': typed, 'appears': appears, 'eleven': eleven, 'thirteen': thirteen, 'dawns': dawns, 'fourteen': fourteen, 'proves': proves,
        'rises': rises, 'lights': lights, 'sixteen': sixteen, 'goodbye': word('0-web', 'yavaya'), 'end': last,
    })
    captions = [(line, CAPTIONS[line], 0.26 if line == '2-16' else 0.232 if line == '0-web' else 0.135) for line in ORDER]
    return Film('puesto', last, shots, voice, {'room': build_room, 'market': build_market, 'land': build_land}, captions, signs, cues)
