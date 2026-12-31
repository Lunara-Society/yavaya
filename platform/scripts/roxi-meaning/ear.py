"""Her ear, letter by letter the same as src/server/domains/roxi/guides/listen.ts."""
import re
import unicodedata

MARKS = re.compile('[\u0300-\u036f]')
WORDS = re.compile('[a-z0-9]+')
SOUNDS = [(re.compile(a), b) for a, b in [
    ('qu|q', 'k'), ('ch', 'q'), ('h', ''), ('v', 'b'), ('c(?=[ei])|z', 's'), ('c', 'k'), ('ll', 'y'), ('g(?=[ei])', 'j'),
    ('gu(?=[ei])', 'g'), ('m(?=[bp])', 'n'), ('x', 's'), (r'([a-qs-z])\1', r'\1'),
]]
_known = {}


def plain(text):
    return MARKS.sub('', unicodedata.normalize('NFD', text.lower()))


def sound(word):
    word = plain(word)
    for a, b in SOUNDS:
        word = a.sub(b, word)
    return word


def listen(text):
    out = []
    for word in WORDS.findall(plain(text)):
        if word not in _known:
            _known[word] = sound(word)
        out.append(_known[word])
    return out


def words_of(text):
    """The different words of a text, without those that have a number in them."""
    return [w for w in dict.fromkeys(listen(text)) if not any(c.isdigit() for c in w)]
