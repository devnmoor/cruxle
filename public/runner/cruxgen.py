"""Deterministic input generators shared by the content build (CPython) and the
in-browser judge (Pyodide).

Large test inputs are stored in the problem bank as short Python expressions,
e.g. ``[ints(100000, -10**9, 10**9, 7), 12]``, and generated on the learner's
machine. Using our own splitmix64 generator (instead of ``random``) guarantees
the exact same inputs on every Python version, so expected-output digests that
were computed at build time stay valid in the browser.
"""

MASK = (1 << 64) - 1


class Rng:
    def __init__(self, seed=0):
        self.state = (seed * 0x9E3779B97F4A7C15 + 0x632BE59BD9B4E019) & MASK

    def next(self):
        self.state = (self.state + 0x9E3779B97F4A7C15) & MASK
        z = self.state
        z = ((z ^ (z >> 30)) * 0xBF58476D1CE4E5B9) & MASK
        z = ((z ^ (z >> 27)) * 0x94D049BB133111EB) & MASK
        return z ^ (z >> 31)

    def randint(self, lo, hi):
        return lo + self.next() % (hi - lo + 1)

    def random(self):
        return self.next() / 18446744073709551616.0

    def choice(self, seq):
        return seq[self.next() % len(seq)]

    def shuffle(self, items):
        for i in range(len(items) - 1, 0, -1):
            j = self.next() % (i + 1)
            items[i], items[j] = items[j], items[i]
        return items

    # convenience helpers mirroring the module-level ones
    def ints(self, n, lo, hi):
        return [self.randint(lo, hi) for _ in range(n)]

    def sorted_ints(self, n, lo, hi):
        return sorted(self.ints(n, lo, hi))

    def distinct(self, n, lo, hi):
        seen = set()
        out = []
        span = hi - lo + 1
        if n > span:
            raise ValueError("not enough distinct values")
        while len(out) < n:
            v = self.randint(lo, hi)
            if v not in seen:
                seen.add(v)
                out.append(v)
        return out

    def letters(self, n, alphabet="abcdefghijklmnopqrstuvwxyz"):
        return "".join(self.choice(alphabet) for _ in range(n))

    def grid(self, rows, cols, p_open, open_ch=".", wall_ch="#", corners=False):
        g = ["".join(open_ch if self.random() < p_open else wall_ch for _ in range(cols)) for _ in range(rows)]
        if corners and rows and cols:
            g[0] = open_ch + g[0][1:]
            g[-1] = g[-1][:-1] + open_ch
        return g

    def binary_grid(self, rows, cols, p_one):
        return [[1 if self.random() < p_one else 0 for _ in range(cols)] for _ in range(rows)]

    def intervals(self, n, max_start, max_len):
        out = []
        for _ in range(n):
            s = self.randint(0, max_start)
            out.append([s, s + self.randint(1, max_len)])
        return out


def ints(n, lo, hi, seed=0):
    return Rng(seed).ints(n, lo, hi)


def sorted_ints(n, lo, hi, seed=0):
    return Rng(seed).sorted_ints(n, lo, hi)


def distinct(n, lo, hi, seed=0):
    return Rng(seed).distinct(n, lo, hi)


def letters(n, alphabet="abcdefghijklmnopqrstuvwxyz", seed=0):
    return Rng(seed).letters(n, alphabet)


def grid(rows, cols, p_open, seed=0, open_ch=".", wall_ch="#", corners=False):
    return Rng(seed).grid(rows, cols, p_open, open_ch, wall_ch, corners)


def binary_grid(rows, cols, p_one, seed=0):
    return Rng(seed).binary_grid(rows, cols, p_one)


def intervals(n, max_start, max_len, seed=0):
    return Rng(seed).intervals(n, max_start, max_len)


GEN_NAMESPACE = {
    "Rng": Rng,
    "ints": ints,
    "sorted_ints": sorted_ints,
    "distinct": distinct,
    "letters": letters,
    "grid": grid,
    "binary_grid": binary_grid,
    "intervals": intervals,
}
