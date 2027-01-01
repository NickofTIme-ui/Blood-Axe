# Which pose on which of the Ironbound's sheets makes which strip (tools/cut-ironbound.py).
# rows: poses in each row; stand: the pose his size is taken from, or ('px', how tall he would stand
# on this sheet), or (pose, share of a standing man)
SHEETS = {
    'walk': dict(rows=[4, 4], stand=('px', 340)),
    'swing1': dict(rows=[4, 4]),
    'swing2': dict(rows=[4, 4]),
    'smash': dict(rows=[4, 4]),
    'react': dict(rows=[4, 4]),
    'knock': dict(rows=[3, 3]),
    'walkD': dict(rows=[4, 4], stand=('px', 455)),
    'walkU': dict(rows=[4, 4], stand=('px', 331)),
    'stand': dict(rows=[4, 4]),
    'kneel': dict(rows=[4, 4]),
    'fleeF': dict(rows=[4, 4], stand=('px', 328)),
    'fleeB': dict(rows=[4, 4], stand=('px', 314)),
    'fleeN': dict(rows=[4, 4], stand=('px', 308)),
    'cowerF': dict(rows=[3, 3], stand=('px', 383)),
    'cowerB': dict(rows=[3, 3], stand=('px', 329),
                   mark=[(254, 736, 13, 16), (706, 738, 15, 12), (1212, 884, 13, 13)]),
    'cowerN': dict(rows=[3, 3], stand=('px', 329)),
    'finish': dict(rows=[5, 5], stand=('px', 435), land=(4, 5, 6)),
    'grab': dict(rows=[4, 4], stand=('px', 328), land=(3,)),
}


def row(sheet, *ids):
    return [(sheet, i) for i in ids]


STRIPS = {
    'walk': row('walk', *range(8)),
    'swing1': row('swing1', *range(8)),
    'atk1': row('swing1', 0, 3, 5, 6, 7),
    'swing2': row('swing2', *range(8)),
    'atk2': row('swing2', 0, 3, 5, 6, 7),
    'smash': row('smash', *range(8)) + row('smash', 0),
    'heavy': row('smash', 0, 3, 4, 6, 6, 7),
    # 0 ready, 1 breathing in, 2 block, 3 hit, 4 knocked flying, 5 lying dead
    'react': row('stand', 0, 1) + row('react', 4, 1) + row('knock', 1, 2),
    'hurt': row('react', 0, 1, 2, 3),
    'recoil': row('react', 0, 5, 6, 3, 7) + row('stand', 0),
    'knock': row('knock', *range(6)),
    'idle': row('stand', 0, 0, 1, 2, 3),
    # (the sheet's third pose steps with the wrong foot: each planted foot is held instead)
    'walkD': row('walkD', 7, 0, 1, 1, 3, 4, 5, 6),
    'walkU': row('walkU', *range(8)),
    'jump': row('stand', 4, 5, 6, 7),
    'kneel': row('kneel', 1, 2, 3),
    'doom': row('kneel', 4, 5, 6, 7),
    'fly': row('stand', 0) + row('grab', 0, 1, 2, 1),
    'scruff': row('stand', 0) + row('grab', 3, 4, 5, 6, 7),
    # an arm gone: F his axe arm (nearest us), B the far one, N both
    'fleeF': row('fleeF', *range(8)), 'cowerF': row('cowerF', *range(6)),
    'fleeB': row('fleeB', *range(8)), 'cowerB': row('cowerB', *range(6)),
    'fleeN': row('fleeN', *range(8)), 'cowerN': row('cowerN', *range(6)),
    # hanging limp: whole, far arm gone, near arm gone, both; then the throat: head back x3, kneeling x3
    'impaled': row('finish', 0, 1, 2, 3),
    'throat': row('finish', 4, 5, 6, 7, 8, 9),
    'drop': row('walk', 3) + row('stand', 5, 7),
}
