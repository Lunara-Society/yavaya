"""Where each phone of the city of glass stands. Apart from city.py because the timing of a film needs it and does not need Blender."""

# How many phones each row has, from the front to the back, and how far from one to the next.
ROWS = ((3, 1.80), (4, 1.80), (4, 2.02), (5, 1.94))
FIRST, STEP = -6.0, 5.0
# The outer ones look a little towards the middle: degrees for each unit aside.
TURN = 5.0
# Where a row's street runs, in front of its phones.
AHEAD = 1.12


def spot(row, column):
    many, wide = ROWS[row]
    x = (column - (many - 1) / 2) * wide
    return x, FIRST - row * STEP, -x * TURN


def order():
    """The way through the city: along the first row to the right, back along the second, and so on, as one walks it."""
    return [(row, column) for row, (many, _) in enumerate(ROWS) for column in (range(many) if row % 2 == 0 else reversed(range(many)))]


def where(i):
    """Where the phone of the district number `i` stands: its middle, and how it is turned."""
    return spot(*order()[i])
