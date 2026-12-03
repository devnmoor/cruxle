PROBLEMS = [
    # ---------------------------------------------------------------- family: count via lower/upper bound
    {
        "id": "bs-count-a",
        "family": "bs-count",
        "pattern": "binary_search",
        "pool": "practice",
        "title": "Ticket Line",
        "difficulty": 2,
        "statement": """
`arrivals` holds the times people joined a ticket line, in non-decreasing order. For each time `t` in `queries`, report how many people
arrived **strictly before** `t`. Return the answers as a list in query order.

- `0 <= len(arrivals), len(queries) <= 100000`
- `0 <= arrivals[i], queries[j] <= 10^9`
""",
        "fn": "arrived_before",
        "params": ["arrivals", "queries"],
        "clue": "many queries against one sorted list",
        "crux": "For each query, the count of arrivals before t is the index of the first arrival >= t (the lower bound), which binary search finds in O(log n) instead of scanning the whole list.",
        "crux_keywords": ["sorted", "binary search", "first", ">= t", "lower bound", "index", "log", "bisect"],
        "hints": [
            "With 100,000 queries and 100,000 arrivals, how long would scanning the list for every query take?",
            "The number of arrivals before t is exactly the position of the first arrival that is >= t.",
            "Binary search (lower bound) per query. Python's bisect.bisect_left does exactly this.",
            "from bisect import bisect_left\nreturn [bisect_left(arrivals, t) for t in queries]\n\n# or by hand: lo, hi = 0, n\n# while lo < hi: mid = (lo+hi)//2; if a[mid] < t: lo = mid+1 else: hi = mid",
        ],
        "solution": """
from bisect import bisect_left
def arrived_before(arrivals, queries):
    return [bisect_left(arrivals, t) for t in queries]
""",
        "brute": """
def arrived_before(arrivals, queries):
    return [sum(1 for a in arrivals if a < t) for t in queries]
""",
        "rand": "lambda g: [g.sorted_ints(g.randint(0, 8), 0, 10), g.ints(g.randint(0, 5), -1, 11)]",
        "tests": [
            {"args": [[1, 3, 3, 5, 9], [3, 4, 10]]},
            {"args": [[2, 4, 6], [0, 2, 7]]},
            {"args": [[5, 5, 5], [5, 6]], "cat": "duplicates"},
            {"args": [[], [1, 2]], "cat": "edge"},
            {"args": [[1, 2], []], "cat": "edge"},
            {"gen": "[sorted_ints(100000, 0, 10**9, 201), ints(100000, 0, 10**9, 202)]", "cat": "large", "size": "100,000 arrivals x 100,000 queries"},
        ],
        "pitfalls": [
            {
                "mistake": "boundary",
                "q": "arrivals = [5, 5, 5], query t = 5. The answer is 0. Which search returns it?",
                "options": ["First index with arrival >= 5 (lower bound)", "First index with arrival > 5 (upper bound)", "Last index with arrival == 5", "Any index with arrival == 5"],
                "answer": 0,
                "why": "'Strictly before' excludes people who arrived exactly at t, so you want the first position where arrival >= t. Upper bound would answer 3.",
            },
        ],
    },
    {
        "id": "bs-count-b",
        "family": "bs-count",
        "pattern": "binary_search",
        "pool": "practice",
        "title": "Score Bands",
        "difficulty": 2,
        "statement": """
`scores` is a list of exam scores in non-decreasing order. Each query `[lo, hi]` (with `lo <= hi`) asks how many scores are between `lo` and `hi`, **inclusive**.
Return the answers in query order.

- `0 <= len(scores), len(queries) <= 100000`
- `0 <= scores[i], lo, hi <= 10^9`
""",
        "fn": "band_counts",
        "params": ["scores", "queries"],
        "clue": "range counts on a sorted list, many queries",
        "crux": "The count in [lo, hi] is (first index with score > hi) minus (first index with score >= lo): two binary searches per query.",
        "crux_keywords": ["sorted", "two", "binary search", "bisect_right", "bisect_left", "minus", "> hi", ">= lo"],
        "hints": [
            "Can you express 'how many are in [lo, hi]' as a difference of two 'how many are below' counts?",
            "count = (number of scores <= hi) - (number of scores < lo). Each of those is a position in the sorted list.",
            "Two binary searches per query: upper bound of hi minus lower bound of lo.",
            "from bisect import bisect_left, bisect_right\nreturn [bisect_right(scores, hi) - bisect_left(scores, lo) for lo, hi in queries]",
        ],
        "solution": """
from bisect import bisect_left, bisect_right
def band_counts(scores, queries):
    return [bisect_right(scores, hi) - bisect_left(scores, lo) for lo, hi in queries]
""",
        "brute": """
def band_counts(scores, queries):
    return [sum(1 for s in scores if lo <= s <= hi) for lo, hi in queries]
""",
        "rand": "lambda g: [g.sorted_ints(g.randint(0, 8), 0, 10), [sorted([g.randint(-1, 11), g.randint(-1, 11)]) for _ in range(g.randint(0, 4))]]",
        "tests": [
            {"args": [[10, 20, 20, 30, 40], [[15, 30], [20, 20], [41, 50]]]},
            {"args": [[1, 2, 3], [[0, 5]]]},
            {"args": [[7, 7, 7, 7], [[7, 7], [6, 6]]], "cat": "duplicates"},
            {"args": [[], [[1, 2]]], "cat": "edge"},
            {"args": [[5], [[5, 5], [1, 4], [6, 9]]], "cat": "edge"},
            {"gen": "[sorted_ints(100000, 0, 10**9, 211), [sorted([a, b]) for a, b in zip(ints(100000, 0, 10**9, 212), ints(100000, 0, 10**9, 213))]]", "cat": "large", "size": "100,000 scores x 100,000 queries"},
        ],
        "pitfalls": [
            {
                "mistake": "boundary",
                "q": "scores = [7, 7, 7], query [7, 7]. You compute bisect_left(hi) - bisect_left(lo). What do you get?",
                "options": ["0 instead of 3", "3", "1", "An IndexError"],
                "answer": 0,
                "why": "Inclusive upper ends need the first index with score > hi (bisect_right). Mixing up left/right bounds is the most common binary search bug.",
            },
        ],
    },
    # ---------------------------------------------------------------- family: binary search on the answer
    {
        "id": "bs-answer-a",
        "family": "bs-answer",
        "pattern": "binary_search",
        "pool": "practice",
        "title": "Moving Day",
        "difficulty": 4,
        "statement": """
Boxes must be moved **in order**; box `i` weighs `weights[i]`. Each trip carries a consecutive group of boxes whose total weight is at most the truck's capacity.
Return the smallest integer capacity that moves every box in at most `trips` trips.

- `1 <= len(weights) <= 30000`
- `1 <= weights[i] <= 500`, `1 <= trips <= len(weights)`
""",
        "fn": "min_capacity",
        "params": ["weights", "trips"],
        "clue": "minimum capacity such that a feasibility check passes",
        "crux": "If a capacity works, every larger capacity works too. That monotonic yes/no lets you binary search the capacity between max(weights) and sum(weights), checking each guess with a greedy O(n) pass.",
        "crux_keywords": ["monotonic", "binary search", "capacity", "answer", "feasible", "greedy", "check", "max", "sum"],
        "hints": [
            "If a truck of capacity 50 can do it in at most `trips` trips, can a truck of capacity 51?",
            "Feasibility is monotonic in capacity. For a fixed capacity, you can count trips greedily: fill the truck until the next box doesn't fit.",
            "Binary search on the answer, over [max(weights), sum(weights)].",
            "def ok(cap): count greedy trips <= trips\nlo, hi = max(weights), sum(weights)\nwhile lo < hi:\n    mid = (lo + hi) // 2\n    if ok(mid): hi = mid\n    else: lo = mid + 1\nreturn lo",
        ],
        "solution": """
def min_capacity(weights, trips):
    def trips_needed(cap):
        used, load = 1, 0
        for w in weights:
            if load + w > cap:
                used += 1
                load = 0
            load += w
        return used
    lo, hi = max(weights), sum(weights)
    while lo < hi:
        mid = (lo + hi) // 2
        if trips_needed(mid) <= trips:
            hi = mid
        else:
            lo = mid + 1
    return lo
""",
        "brute": """
def min_capacity(weights, trips):
    cap = max(weights)
    while True:
        used, load = 1, 0
        for w in weights:
            if load + w > cap:
                used += 1
                load = 0
            load += w
        if used <= trips:
            return cap
        cap += 1
""",
        "rand": "lambda g: (lambda w: [w, g.randint(1, len(w))])(g.ints(g.randint(1, 7), 1, 9))",
        "tests": [
            {"args": [[1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 5]},
            {"args": [[3, 2, 2, 4, 1, 4], 3]},
            {"args": [[1, 2, 3, 1, 1], 4]},
            {"args": [[7], 1], "cat": "edge"},
            {"args": [[5, 5, 5], 3], "cat": "edge"},
            {"args": [[2, 2, 2, 2], 1], "cat": "edge"},
            {"gen": "[ints(30000, 1, 500, 221), 37]", "cat": "large", "size": "n = 30,000"},
        ],
        "pitfalls": [
            {
                "mistake": "boundary",
                "q": "You start the search at lo = 1. Which input gives a wrong answer with your greedy check?",
                "options": ["weights = [7], trips = 1 (a capacity below 7 'fits' by starting new trips forever)", "weights = [1, 1], trips = 2", "weights = [3, 3], trips = 1", "None: lo = 1 is always fine"],
                "answer": 0,
                "why": "A capacity smaller than the heaviest box can never carry it, but a naive greedy count still returns a finite number. Start lo at max(weights).",
            },
            {
                "mistake": "wrong_pattern",
                "q": "Which phrase in a problem is the strongest hint for 'binary search on the answer'?",
                "options": ["'smallest capacity such that ... is possible'", "'consecutive group of boxes'", "'in order'", "'integer weights'"],
                "answer": 0,
                "why": "'Smallest X such that it works' plus 'bigger X always works too' is the signature of searching over the answer.",
            },
        ],
    },
    {
        "id": "bs-answer-b",
        "family": "bs-answer",
        "pattern": "binary_search",
        "pool": "practice",
        "title": "Reading Plan",
        "difficulty": 3,
        "statement": """
You must read every chapter; chapter `i` has `pages[i]` pages. Each hour you read from **one** chapter only, at most `speed` pages
(if fewer pages are left in that chapter, you finish it and rest for the rest of the hour).
Return the smallest integer `speed` that finishes all chapters within `hours` hours.

- `1 <= len(pages) <= 30000`, `len(pages) <= hours <= 10^9`
- `1 <= pages[i] <= 10^9`
""",
        "fn": "min_speed",
        "params": ["pages", "hours"],
        "clue": "smallest speed that finishes in time",
        "crux": "Hours needed only go down as speed goes up, so binary search the speed from 1 to max(pages); each guess costs one pass summing ceil(pages / speed).",
        "crux_keywords": ["monotonic", "binary search", "speed", "ceil", "answer", "feasible", "max"],
        "hints": [
            "If speed 30 finishes in time, will speed 31 also finish in time?",
            "For a fixed speed, hours = sum of ceil(p / speed). That's monotonic in speed, so you can search over speed.",
            "Binary search on the answer over [1, max(pages)].",
            "lo, hi = 1, max(pages)\nwhile lo < hi:\n    mid = (lo + hi) // 2\n    if sum((p + mid - 1) // mid for p in pages) <= hours: hi = mid\n    else: lo = mid + 1\nreturn lo",
        ],
        "solution": """
def min_speed(pages, hours):
    lo, hi = 1, max(pages)
    while lo < hi:
        mid = (lo + hi) // 2
        if sum((p + mid - 1) // mid for p in pages) <= hours:
            hi = mid
        else:
            lo = mid + 1
    return lo
""",
        "brute": """
def min_speed(pages, hours):
    s = 1
    while sum((p + s - 1) // s for p in pages) > hours:
        s += 1
    return s
""",
        "rand": "lambda g: (lambda c: [c, g.randint(len(c), len(c) + 6)])(g.ints(g.randint(1, 6), 1, 12))",
        "tests": [
            {"args": [[3, 6, 7, 11], 8]},
            {"args": [[30, 11, 23, 4, 20], 5]},
            {"args": [[30, 11, 23, 4, 20], 6]},
            {"args": [[1], 1], "cat": "edge"},
            {"args": [[1000000000], 2], "cat": "edge"},
            {"args": [[5, 5, 5], 1000], "cat": "edge"},
            {"gen": "[ints(30000, 1, 10**9, 223), 1000000]", "cat": "large", "size": "n = 30,000"},
        ],
    },
    # ---------------------------------------------------------------- family: rotated sorted array
    {
        "id": "bs-rot-a",
        "family": "bs-rot",
        "pattern": "binary_search",
        "pool": "practice",
        "title": "Rotated Timetable",
        "difficulty": 3,
        "statement": """
A timetable of **distinct** departure times was sorted, then rotated at an unknown point (for example `[40, 50, 10, 20, 30]`).
For each time in `queries`, return its index in `times`, or `-1` if it isn't there. Answer each query in `O(log n)` time without building extra data structures.

- `0 <= len(times), len(queries) <= 100000`
""",
        "fn": "find_times",
        "params": ["times", "queries"],
        "clue": "sorted-but-rotated + lookups in log time",
        "crux": "At every midpoint, at least one half of a rotated sorted array is in normal sorted order. Check whether the target lies inside that sorted half's range; if so search it, otherwise search the other half.",
        "crux_keywords": ["half", "sorted", "rotated", "mid", "range", "inside", "other half", "binary search"],
        "hints": [
            "Pick the middle element of a rotated sorted array. Can both halves be 'broken'?",
            "One side of mid is always sorted. If times[lo] <= times[mid], the left half is sorted, so the target is in it exactly when times[lo] <= t < times[mid].",
            "Modified binary search: decide which half is sorted, then whether the target is inside it.",
            "lo, hi = 0, n - 1\nwhile lo <= hi:\n    mid = (lo + hi) // 2\n    if a[mid] == t: return mid\n    if a[lo] <= a[mid]:\n        if a[lo] <= t < a[mid]: hi = mid - 1\n        else: lo = mid + 1\n    else:\n        if a[mid] < t <= a[hi]: lo = mid + 1\n        else: hi = mid - 1\nreturn -1",
        ],
        "solution": """
def find_times(times, queries):
    def search(t):
        lo, hi = 0, len(times) - 1
        while lo <= hi:
            mid = (lo + hi) // 2
            if times[mid] == t:
                return mid
            if times[lo] <= times[mid]:
                if times[lo] <= t < times[mid]:
                    hi = mid - 1
                else:
                    lo = mid + 1
            else:
                if times[mid] < t <= times[hi]:
                    lo = mid + 1
                else:
                    hi = mid - 1
        return -1
    return [search(t) for t in queries]
""",
        "brute": """
def find_times(times, queries):
    out = []
    for t in queries:
        out.append(times.index(t) if t in times else -1)
    return out
""",
        "rand": "lambda g: (lambda a, r: [a[r:] + a[:r], g.ints(g.randint(0, 5), 0, 20)])(sorted(g.distinct(g.randint(0, 8), 0, 20)), g.randint(0, 8))",
        "tests": [
            {"args": [[40, 50, 10, 20, 30], [10, 50, 35]]},
            {"args": [[4, 5, 6, 7, 0, 1, 2], [0, 3]]},
            {"args": [[1, 2, 3, 4], [4, 1]], "cat": "edge"},
            {"args": [[], [5]], "cat": "edge"},
            {"args": [[8], [8, 9]], "cat": "edge"},
            {"args": [[3, 1], [1, 3, 2]], "cat": "edge"},
            {"gen": "(lambda a, r: [a[r:] + a[:r], ints(50000, 0, 10**9, 233)])(sorted(distinct(100000, 0, 10**9, 231)), 37813)", "cat": "large", "size": "100,000 times x 50,000 queries"},
        ],
        "pitfalls": [
            {
                "mistake": "boundary",
                "q": "Your sorted-left-half test is `times[lo] < times[mid]` (strict). Which input breaks it?",
                "options": ["times = [3, 1], query 1", "times = [1, 2, 3], query 2", "times = [], query 5", "times = [5, 6, 1, 2, 3, 4], query 6"],
                "answer": 0,
                "why": "With two elements, lo == mid, so the left 'half' is just one element and is sorted. The strict check misclassifies it and searches the wrong side.",
            },
        ],
    },
    {
        "id": "bs-rot-b",
        "family": "bs-rot",
        "pattern": "binary_search",
        "pool": "practice",
        "title": "Earliest Shift",
        "difficulty": 2,
        "statement": """
A list of **distinct** shift start times was sorted, then rotated an unknown number of places. Return the **index** of the earliest time.
Aim for `O(log n)`.

- `1 <= len(times) <= 100000`
""",
        "fn": "earliest_index",
        "params": ["times"],
        "clue": "sorted-but-rotated + find the rotation point",
        "crux": "Compare the middle with the last element: if times[mid] > times[-1], the drop (and the minimum) is to the right of mid; otherwise the minimum is at mid or to its left.",
        "crux_keywords": ["mid", "last", "compare", "right", "left", "rotation", "drop", "binary search"],
        "hints": [
            "In [40, 50, 10, 20, 30], how does every element before the minimum compare to the last element?",
            "Everything left of the minimum is bigger than the last element; everything from the minimum on is <= it. That's a sorted yes/no you can binary search.",
            "Binary search for the first index whose value is <= times[-1].",
            "lo, hi = 0, n - 1\nwhile lo < hi:\n    mid = (lo + hi) // 2\n    if times[mid] > times[hi]: lo = mid + 1\n    else: hi = mid\nreturn lo",
        ],
        "solution": """
def earliest_index(times):
    lo, hi = 0, len(times) - 1
    while lo < hi:
        mid = (lo + hi) // 2
        if times[mid] > times[hi]:
            lo = mid + 1
        else:
            hi = mid
    return lo
""",
        "brute": """
def earliest_index(times):
    return times.index(min(times))
""",
        "rand": "lambda g: (lambda a, r: [a[r:] + a[:r]])(sorted(g.distinct(g.randint(1, 8), 0, 20)), g.randint(0, 7))",
        "tests": [
            {"args": [[40, 50, 10, 20, 30]]},
            {"args": [[3, 4, 5, 1, 2]]},
            {"args": [[1, 2, 3]], "cat": "edge"},
            {"args": [[9]], "cat": "edge"},
            {"args": [[2, 1]], "cat": "edge"},
        ],
    },
    # ---------------------------------------------------------------- held-out assessment
    {
        "id": "as-bs-sensors",
        "family": "as-bs-sensors",
        "pattern": "binary_search",
        "pool": "assessment",
        "title": "Sensor Spacing",
        "difficulty": 4,
        "statement": """
A ridge has mounting points at **distinct** positions `points` (any order). You must mount `sensors` sensors on different points so that the
**smallest** distance between any two sensors is as large as possible. Return that largest possible smallest distance.

- `2 <= sensors <= len(points) <= 30000`
- `0 <= points[i] <= 10^9`
""",
        "fn": "best_spacing",
        "params": ["points", "sensors"],
        "clue": "maximize the minimum gap",
        "crux": "If you can place all sensors with every gap >= d, you can also do it for any smaller d. Binary search d, and check each guess greedily: sort the points and place a sensor at the first point that's at least d past the previous one.",
        "crux_keywords": ["binary search", "answer", "gap", "greedy", "sort", "place", "monotonic", "check"],
        "hints": [
            "If every gap can be at least 10, can every gap be at least 9?",
            "For a fixed gap d, place sensors greedily from the left on sorted points. If that places enough, d is feasible.",
            "Binary search on the answer d, with a greedy feasibility check.",
            "p = sorted(points)\nlo, hi = 0, p[-1] - p[0]\nwhile lo < hi:\n    mid = (lo + hi + 1) // 2\n    if can_place(mid): lo = mid\n    else: hi = mid - 1\nreturn lo",
        ],
        "solution": """
def best_spacing(points, sensors):
    p = sorted(points)
    def ok(d):
        placed, last = 1, p[0]
        for x in p[1:]:
            if x - last >= d:
                placed += 1
                last = x
        return placed >= sensors
    lo, hi = 0, p[-1] - p[0]
    while lo < hi:
        mid = (lo + hi + 1) // 2
        if ok(mid):
            lo = mid
        else:
            hi = mid - 1
    return lo
""",
        "brute": """
from itertools import combinations
def best_spacing(points, sensors):
    p = sorted(points)
    return max(min(b - a for a, b in zip(c, c[1:])) for c in combinations(p, sensors))
""",
        "rand": "lambda g: (lambda p: [p, g.randint(2, len(p))])(g.distinct(g.randint(2, 7), 0, 30))",
        "tests": [
            {"args": [[1, 2, 8, 4, 9], 3]},
            {"args": [[5, 4, 3, 2, 1, 1000000000], 2]},
            {"args": [[0, 10], 2], "cat": "edge"},
            {"args": [[1, 2, 3, 4], 4], "cat": "edge"},
            {"args": [[10, 1, 7, 13, 4], 3]},
            {"gen": "[distinct(30000, 0, 10**9, 241), 1000]", "cat": "large", "size": "n = 30,000"},
        ],
    },
]
