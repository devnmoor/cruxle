PROBLEMS = [
    # ---------------------------------------------------------------- family: merge overlaps
    {
        "id": "iv-merge-a",
        "family": "iv-merge",
        "pattern": "intervals",
        "pool": "practice",
        "title": "Merge Bookings",
        "difficulty": 2,
        "statement": """
Room bookings are `[start, end]` pairs (inclusive, `start <= end`) in any order. Merge every group of bookings that overlap **or touch**
(one ends exactly when the next starts) into a single booking. Return the merged bookings sorted by start.

- `0 <= len(bookings) <= 100000`
- `0 <= start <= end <= 2 * 10^9`
""",
        "fn": "merge_bookings",
        "params": ["bookings"],
        "clue": "start/end pairs that may overlap, in any order",
        "crux": "Sort by start. Then each booking either extends the last merged booking (if it starts at or before that booking's end) or starts a new one, so a single pass finishes the job.",
        "crux_keywords": ["sort", "start", "extend", "last", "end", "max", "new", "one pass"],
        "hints": [
            "If the bookings were in order of start time, how would you decide whether the next one belongs with the previous group?",
            "After sorting by start, booking b overlaps the current merged block exactly when b.start <= block.end. Then the block's end becomes max(block.end, b.end).",
            "Sort by start + sweep, keeping the last merged interval.",
            "out = []\nfor s, e in sorted(bookings):\n    if out and s <= out[-1][1]: out[-1][1] = max(out[-1][1], e)\n    else: out.append([s, e])\nreturn out",
        ],
        "solution": """
def merge_bookings(bookings):
    out = []
    for s, e in sorted(bookings):
        if out and s <= out[-1][1]:
            out[-1][1] = max(out[-1][1], e)
        else:
            out.append([s, e])
    return out
""",
        "brute": """
def merge_bookings(bookings):
    blocks = [list(b) for b in bookings]
    merged = True
    while merged:
        merged = False
        for i in range(len(blocks)):
            for j in range(i + 1, len(blocks)):
                a, b = blocks[i], blocks[j]
                if a[0] <= b[1] and b[0] <= a[1]:
                    blocks[i] = [min(a[0], b[0]), max(a[1], b[1])]
                    blocks.pop(j)
                    merged = True
                    break
            if merged:
                break
    return sorted(blocks)
""",
        "rand": "lambda g: [g.intervals(g.randint(0, 6), 10, 4)]",
        "tests": [
            {"args": [[[1, 3], [2, 6], [8, 10], [15, 18]]]},
            {"args": [[[1, 4], [4, 5]]], "cat": "constraint"},
            {"args": [[[5, 9], [1, 2], [2, 3]]]},
            {"args": [[]], "cat": "edge"},
            {"args": [[[3, 3]]], "cat": "edge"},
            {"args": [[[1, 10], [2, 3], [4, 5]]]},
            {"args": [[[1, 2], [1, 2]]], "cat": "duplicates"},
            {"gen": "[intervals(50000, 10**9, 5000, 361)]", "cat": "large", "size": "n = 50,000"},
        ],
        "pitfalls": [
            {
                "mistake": "wrong_details",
                "q": "[[1, 10], [2, 3], [4, 5]] after sorting. Your code sets the block end to the new booking's end when merging. What do you return?",
                "options": ["[[1, 5]] instead of [[1, 10]]", "[[1, 10]]", "[[1, 3], [4, 5]]", "[[2, 5]]"],
                "answer": 0,
                "why": "A booking can sit completely inside the current block. The block's end must be max(old end, new end), not the new end.",
            },
        ],
    },
    {
        "id": "iv-merge-b",
        "family": "iv-merge",
        "pattern": "intervals",
        "pool": "practice",
        "title": "Covered Minutes",
        "difficulty": 2,
        "statement": """
Security cameras record during half-open time ranges `[start, end)` (they record minute `start` up to but not including `end`), given in any order.
Return how many minutes are recorded by **at least one** camera.

- `0 <= len(ranges) <= 100000`
- `0 <= start < end <= 2 * 10^9`
""",
        "fn": "covered_minutes",
        "params": ["ranges"],
        "clue": "union of possibly overlapping time ranges",
        "crux": "Sort by start and merge overlapping ranges as you sweep; the covered total is the sum of the merged lengths, so overlaps are never counted twice.",
        "crux_keywords": ["sort", "merge", "sweep", "union", "sum", "length", "overlap", "once"],
        "hints": [
            "Adding up every range's length double-counts overlaps. What if the ranges didn't overlap at all?",
            "Merge overlapping ranges first (sort by start, extend the current block while the next one starts before it ends), then add up block lengths.",
            "Sort + merge sweep.",
            "total = 0; cur_s = cur_e = None\nfor s, e in sorted(ranges):\n    if cur_e is None or s > cur_e: add cur block, start new\n    else: cur_e = max(cur_e, e)\nadd last block; return total",
        ],
        "solution": """
def covered_minutes(ranges):
    total = 0
    cur_s = cur_e = None
    for s, e in sorted(ranges):
        if cur_e is None or s > cur_e:
            if cur_e is not None:
                total += cur_e - cur_s
            cur_s, cur_e = s, e
        else:
            cur_e = max(cur_e, e)
    if cur_e is not None:
        total += cur_e - cur_s
    return total
""",
        "brute": """
def covered_minutes(ranges):
    minutes = set()
    for s, e in ranges:
        minutes.update(range(s, e))
    return len(minutes)
""",
        "rand": "lambda g: [g.intervals(g.randint(0, 6), 10, 4)]",
        "tests": [
            {"args": [[[1, 4], [2, 6], [8, 9]]]},
            {"args": [[[0, 5], [5, 10]]], "cat": "constraint"},
            {"args": [[[3, 7], [1, 2]]]},
            {"args": [[]], "cat": "edge"},
            {"args": [[[0, 1]]], "cat": "edge"},
            {"args": [[[1, 100], [10, 20], [30, 40]]]},
            {"gen": "[intervals(100000, 10**9, 5000, 362)]", "cat": "large", "size": "n = 100,000", "brute": False},
        ],
    },
    # ---------------------------------------------------------------- family: max overlap at once (sweep)
    {
        "id": "iv-overlap-a",
        "family": "iv-overlap",
        "pattern": "intervals",
        "pool": "practice",
        "title": "Rooms Needed",
        "difficulty": 3,
        "statement": """
Meetings are half-open `[start, end)` pairs in any order (a meeting ending at 10 frees its room for one starting at 10).
Return the minimum number of rooms so every meeting has a room, which is the largest number of meetings happening at the same moment.

- `0 <= len(meetings) <= 100000`
- `0 <= start < end <= 10^9`
""",
        "fn": "rooms_needed",
        "params": ["meetings"],
        "clue": "how many overlap at the same moment",
        "crux": "Only starts and ends change the count. Sort the start times and end times separately and sweep: each start takes a room unless an earlier meeting has already ended (end <= start), in which case its room is reused.",
        "crux_keywords": ["sort", "starts", "ends", "sweep", "count", "events", "reuse", "<="],
        "hints": [
            "The number of meetings in progress only changes at a start or an end. What if you processed those moments in time order?",
            "Sort starts and ends separately. Walk through starts; before counting a new start, release every meeting whose end <= that start.",
            "Sweep line over sorted start/end events (or a min-heap of end times).",
            "starts = sorted(s); ends = sorted(e); j = rooms = best = 0\nfor s in starts:\n    while ends[j] <= s: rooms -= 1; j += 1\n    rooms += 1; best = max(best, rooms)\nreturn best",
        ],
        "solution": """
def rooms_needed(meetings):
    starts = sorted(s for s, _ in meetings)
    ends = sorted(e for _, e in meetings)
    j = rooms = best = 0
    for s in starts:
        while ends[j] <= s:
            rooms -= 1
            j += 1
        rooms += 1
        best = max(best, rooms)
    return best
""",
        "brute": """
def rooms_needed(meetings):
    best = 0
    for s, _ in meetings:
        best = max(best, sum(1 for a, b in meetings if a <= s < b))
    return best
""",
        "rand": "lambda g: [g.intervals(g.randint(0, 7), 10, 5)]",
        "tests": [
            {"args": [[[0, 30], [5, 10], [15, 20]]]},
            {"args": [[[7, 10], [2, 4]]]},
            {"args": [[[1, 5], [5, 10], [10, 15]]], "cat": "constraint"},
            {"args": [[]], "cat": "edge"},
            {"args": [[[1, 2]]], "cat": "edge"},
            {"args": [[[1, 4], [1, 4], [1, 4]]], "cat": "duplicates"},
            {"gen": "[intervals(100000, 10**6, 1000, 371)]", "cat": "large", "size": "n = 100,000"},
        ],
        "pitfalls": [
            {
                "mistake": "boundary",
                "q": "Meetings [1, 5) and [5, 10). Your release check is `ends[j] < s`. How many rooms do you report?",
                "options": ["2 instead of 1", "1", "0", "3"],
                "answer": 0,
                "why": "With half-open meetings, a room that frees at 5 can be reused at 5. The release check must be ends[j] <= s.",
            },
        ],
    },
    {
        "id": "iv-overlap-b",
        "family": "iv-overlap",
        "pattern": "intervals",
        "pool": "practice",
        "title": "Peak Riders",
        "difficulty": 3,
        "statement": """
A shuttle runs along one road. Each trip `[riders, board, leave]` means `riders` people get on at mile `board` and get off at mile `leave` (`board < leave`).
At any mile, people leaving get off before new people get on. Return the largest number of people on the shuttle at once.

- `0 <= len(trips) <= 100000`
- `1 <= riders <= 1000`, `0 <= board < leave <= 10^6`
""",
        "fn": "peak_riders",
        "params": ["trips"],
        "clue": "load over time from many start/stop ranges",
        "crux": "Turn every trip into two events: +riders at board, -riders at leave. Sort events by position, with leaving before boarding at the same mile, and track the running total's maximum.",
        "crux_keywords": ["events", "+riders", "-riders", "sort", "running", "sweep", "leave before", "max"],
        "hints": [
            "Does the load change anywhere other than at the boarding and leaving miles?",
            "Make an event list: (board, +riders) and (leave, -riders). Process in mile order; at the same mile, apply the minus first.",
            "Sweep line with sorted events (or a difference array when miles are small).",
            "events = [(b, r) for r, b, _ in trips] + [(l, -r) for r, _, l in trips]\nload = best = 0\nfor _, d in sorted(events): load += d; best = max(best, load)\nreturn best",
        ],
        "solution": """
def peak_riders(trips):
    events = []
    for r, b, l in trips:
        events.append((b, r))
        events.append((l, -r))
    events.sort()
    load = best = 0
    for _, d in events:
        load += d
        best = max(best, load)
    return best
""",
        "brute": """
def peak_riders(trips):
    best = 0
    for _, b, _ in trips:
        best = max(best, sum(r for r, s, e in trips if s <= b < e))
    return best
""",
        "rand": "lambda g: [[[g.randint(1, 5), s, e] for s, e in g.intervals(g.randint(0, 6), 10, 5)]]",
        "tests": [
            {"args": [[[2, 1, 5], [3, 3, 7]]]},
            {"args": [[[2, 1, 5], [3, 5, 7]]], "cat": "constraint"},
            {"args": [[[3, 2, 7], [3, 7, 9], [8, 3, 9]]]},
            {"args": [[]], "cat": "edge"},
            {"args": [[[4, 0, 1]]], "cat": "edge"},
            {"gen": "[[[r, s, e] for r, (s, e) in zip(ints(100000, 1, 50, 381), intervals(100000, 10**6 - 2000, 2000, 382))]]", "cat": "large", "size": "n = 100,000"},
        ],
    },
    # ---------------------------------------------------------------- family: greedy by earliest end
    {
        "id": "iv-pick-a",
        "family": "iv-pick",
        "pattern": "intervals",
        "pool": "practice",
        "title": "Most Talks",
        "difficulty": 3,
        "statement": """
A conference schedule lists talks as half-open `[start, end)` pairs. You want to attend as many **whole** talks as possible, one at a time
(a talk ending at 10 lets you catch one starting at 10). Return the maximum number of talks you can attend.

- `0 <= len(talks) <= 100000`
- `0 <= start < end <= 10^9`
""",
        "fn": "most_talks",
        "params": ["talks"],
        "clue": "pick the most non-overlapping ranges",
        "crux": "Always take the talk that ends earliest among those you can still attend: it leaves the most time for the rest. Sort by end time and take each talk that starts at or after the last chosen end.",
        "crux_keywords": ["sort", "end", "earliest", "greedy", "take", "last", "leaves", "most time"],
        "hints": [
            "If you could only pick the first talk to attend, which choice would leave you the most options afterward?",
            "The talk that ends earliest. After it, the same argument applies to the remaining talks that start no earlier than its end.",
            "Greedy: sort by end time.",
            "count = 0; last_end = -inf\nfor s, e in sorted(talks, key=lambda t: t[1]):\n    if s >= last_end: count += 1; last_end = e\nreturn count",
        ],
        "solution": """
def most_talks(talks):
    count = 0
    last_end = float("-inf")
    for s, e in sorted(talks, key=lambda t: t[1]):
        if s >= last_end:
            count += 1
            last_end = e
    return count
""",
        "brute": """
def most_talks(talks):
    t = sorted(talks, key=lambda x: x[1])
    n = len(t)
    best = [0] * (n + 1)
    for i in range(1, n + 1):
        s, e = t[i - 1]
        j = i - 1
        while j > 0 and t[j - 1][1] > s:
            j -= 1
        best[i] = max(best[i - 1], best[j] + 1)
    return best[n]
""",
        "rand": "lambda g: [g.intervals(g.randint(0, 7), 10, 5)]",
        "tests": [
            {"args": [[[1, 3], [2, 4], [3, 5], [6, 7]]]},
            {"args": [[[1, 10], [2, 3], [3, 4], [4, 5]]]},
            {"args": [[[1, 2], [2, 3], [3, 4]]], "cat": "constraint"},
            {"args": [[]], "cat": "edge"},
            {"args": [[[5, 6]]], "cat": "edge"},
            {"args": [[[1, 5], [1, 5], [1, 5]]], "cat": "duplicates"},
            {"gen": "[intervals(100000, 10**7, 3000, 391)]", "cat": "large", "size": "n = 100,000"},
        ],
        "pitfalls": [
            {
                "mistake": "wrong_details",
                "q": "Talks [[1, 10], [2, 3], [3, 4], [4, 5]]. You sort by START and greedily take talks. How many do you get?",
                "options": ["1, but the answer is 3", "3", "4", "2"],
                "answer": 0,
                "why": "Sorting by start grabs the long [1, 10) first and blocks everything. Sorting by end is what makes the greedy choice safe.",
            },
        ],
    },
    {
        "id": "iv-pick-b",
        "family": "iv-pick",
        "pattern": "intervals",
        "pool": "practice",
        "title": "Spotlights",
        "difficulty": 3,
        "statement": """
Each dancer stays within a closed stretch `[left, right]` of the stage. A spotlight placed at integer position `x` lights every dancer with `left <= x <= right`.
Return the fewest spotlights that light every dancer.

- `0 <= len(dancers) <= 100000`
- `0 <= left <= right <= 10^9`
""",
        "fn": "min_spotlights",
        "params": ["dancers"],
        "clue": "fewest points that hit every range",
        "crux": "Look at the dancer whose stretch ends first: some spotlight must be at or before that end, and putting it exactly at the end covers the most other dancers. Sort by right end and place a light only when the current dancer isn't already lit.",
        "crux_keywords": ["sort", "right", "end", "earliest", "place", "at the end", "greedy", "lit"],
        "hints": [
            "Consider the dancer whose stretch ends first. Where is the best place for the light that covers them?",
            "At their right end: any light that covers them is at or before that point, and moving it right as far as possible can only cover more dancers.",
            "Greedy: sort by right end.",
            "lights = 0; last = -inf\nfor l, r in sorted(dancers, key=lambda d: d[1]):\n    if l > last: lights += 1; last = r\nreturn lights",
        ],
        "solution": """
def min_spotlights(dancers):
    lights = 0
    last = float("-inf")
    for l, r in sorted(dancers, key=lambda d: d[1]):
        if l > last:
            lights += 1
            last = r
    return lights
""",
        "brute": """
from itertools import combinations
def min_spotlights(dancers):
    if not dancers:
        return 0
    spots = sorted({r for _, r in dancers})
    for k in range(1, len(spots) + 1):
        for combo in combinations(spots, k):
            if all(any(l <= x <= r for x in combo) for l, r in dancers):
                return k
    return len(spots)
""",
        "rand": "lambda g: [[[s, e - 1] for s, e in g.intervals(g.randint(0, 6), 10, 4)]]",
        "tests": [
            {"args": [[[10, 16], [2, 8], [1, 6], [7, 12]]]},
            {"args": [[[1, 2], [3, 4], [5, 6], [7, 8]]]},
            {"args": [[[1, 2], [2, 3], [3, 4], [4, 5]]], "cat": "constraint"},
            {"args": [[]], "cat": "edge"},
            {"args": [[[4, 4]]], "cat": "edge"},
            {"gen": "[intervals(100000, 10**7, 3000, 401)]", "cat": "large", "size": "n = 100,000"},
        ],
    },
    # ---------------------------------------------------------------- held-out assessment
    {
        "id": "as-iv-free",
        "family": "as-iv-free",
        "pattern": "intervals",
        "pool": "assessment",
        "title": "Common Free Time",
        "difficulty": 3,
        "statement": """
A team's calendar is a list of busy blocks `[start, end)` from all members, in any order. The workday runs from `0` to `day`, and every block lies inside it.
Return every free gap `[start, end)` when **nobody** is busy, sorted by start. Gaps must have positive length, and touching busy blocks leave no gap between them.

- `0 <= len(busy) <= 50000`, `1 <= day <= 2 * 10^6`
""",
        "fn": "free_gaps",
        "params": ["busy", "day"],
        "clue": "free time between overlapping busy ranges",
        "crux": "Merge all busy blocks after sorting by start; the free gaps are exactly the spaces between consecutive merged blocks, plus before the first and after the last.",
        "crux_keywords": ["sort", "merge", "gaps", "between", "consecutive", "before", "after"],
        "hints": [
            "Whose schedule a block came from doesn't matter. What do all the busy blocks look like once overlaps are combined?",
            "Sort by start and sweep, tracking the latest busy end so far. Whenever the next block starts after that end, the space in between is free.",
            "Sort + merge sweep, emitting gaps.",
            "gaps = []; t = 0\nfor s, e in sorted(busy):\n    if s > t: gaps.append([t, s])\n    t = max(t, e)\nif t < day: gaps.append([t, day])\nreturn gaps",
        ],
        "solution": """
def free_gaps(busy, day):
    gaps = []
    t = 0
    for s, e in sorted(busy):
        if s > t:
            gaps.append([t, s])
        t = max(t, e)
    if t < day:
        gaps.append([t, day])
    return gaps
""",
        "brute": """
def free_gaps(busy, day):
    taken = [False] * day
    for s, e in busy:
        for m in range(s, e):
            taken[m] = True
    gaps = []
    m = 0
    while m < day:
        if not taken[m]:
            start = m
            while m < day and not taken[m]:
                m += 1
            gaps.append([start, m])
        else:
            m += 1
    return gaps
""",
        "rand": "lambda g: [g.intervals(g.randint(0, 5), 12, 4), 17]",
        "tests": [
            {"args": [[[1, 3], [6, 7], [2, 4], [2, 5], [9, 12]], 15]},
            {"args": [[[0, 5], [5, 10]], 10], "cat": "constraint"},
            {"args": [[], 8], "cat": "edge"},
            {"args": [[[0, 8]], 8], "cat": "edge"},
            {"args": [[[3, 4]], 4], "cat": "edge"},
            {"gen": "[intervals(50000, 10**6, 30, 411), 10**6 + 40]", "cat": "large", "size": "n = 50,000"},
        ],
    },
]
