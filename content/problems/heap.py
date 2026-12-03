PROBLEMS = [
    # ---------------------------------------------------------------- family: running k-th order statistic
    {
        "id": "heap-kth-a",
        "family": "heap-kth",
        "pattern": "heap",
        "pool": "practice",
        "title": "Kth Loudest",
        "difficulty": 3,
        "statement": """
Noise readings arrive one at a time in `readings`. After each reading, report the `k`-th **largest** reading seen so far (counting repeats),
or `-1` if fewer than `k` readings have arrived. Return all reports as a list.

- `0 <= len(readings) <= 100000`, `1 <= k <= 100000`
- `0 <= readings[i] <= 10^9`
""",
        "fn": "kth_loudest",
        "params": ["readings", "k"],
        "clue": "k-th largest as data keeps arriving",
        "crux": "Keep only the k largest readings in a min-heap. Its top is the smallest of the top k, which is exactly the k-th largest; a new reading only matters if it beats that top.",
        "crux_keywords": ["min-heap", "size k", "top", "smallest", "k largest", "heappush", "heappop", "replace"],
        "hints": [
            "Re-sorting all readings after every new one is O(n^2 log n). Do you need all of them, or just some?",
            "Only the k largest so far matter. Among those k, the one you report is the smallest. Which structure gives the smallest element of a changing set fast?",
            "A min-heap capped at size k.",
            "heap = []; out = []\nfor x in readings:\n    if len(heap) < k: heappush(heap, x)\n    elif x > heap[0]: heapreplace(heap, x)\n    out.append(heap[0] if len(heap) == k else -1)\nreturn out",
        ],
        "solution": """
import heapq
def kth_loudest(readings, k):
    heap = []
    out = []
    for x in readings:
        if len(heap) < k:
            heapq.heappush(heap, x)
        elif x > heap[0]:
            heapq.heapreplace(heap, x)
        out.append(heap[0] if len(heap) == k else -1)
    return out
""",
        "brute": """
def kth_loudest(readings, k):
    out = []
    for i in range(len(readings)):
        s = sorted(readings[:i + 1], reverse=True)
        out.append(s[k - 1] if len(s) >= k else -1)
    return out
""",
        "rand": "lambda g: [g.ints(g.randint(0, 8), 0, 9), g.randint(1, 3)]",
        "tests": [
            {"args": [[4, 5, 8, 2, 3, 5, 10, 9, 4], 3]},
            {"args": [[1, 2, 3], 1]},
            {"args": [[7, 7, 7], 2], "cat": "duplicates"},
            {"args": [[], 2], "cat": "edge"},
            {"args": [[5], 2], "cat": "edge"},
            {"gen": "[ints(100000, 0, 10**9, 311), 50]", "cat": "large", "size": "n = 100,000"},
        ],
        "pitfalls": [
            {
                "mistake": "wrong_details",
                "q": "To track the k-th LARGEST, which heap do you keep, and of what size?",
                "options": ["A min-heap holding the k largest so far", "A max-heap of everything", "A max-heap holding the k smallest", "A min-heap of everything"],
                "answer": 0,
                "why": "The k-th largest is the smallest member of the top-k club. A min-heap of size k exposes exactly that at heap[0].",
            },
        ],
    },
    {
        "id": "heap-kth-b",
        "family": "heap-kth",
        "pattern": "heap",
        "pool": "practice",
        "title": "Kth Cheapest Offer",
        "difficulty": 3,
        "statement": """
Price offers for a used bike arrive one at a time in `offers`. After each offer, report the `k`-th **smallest** offer seen so far (counting repeats),
or `-1` if fewer than `k` offers have arrived. Return all reports as a list.

- `0 <= len(offers) <= 100000`, `1 <= k <= 100000`
- `0 <= offers[i] <= 10^9`
""",
        "fn": "kth_cheapest",
        "params": ["offers", "k"],
        "clue": "k-th smallest as data keeps arriving",
        "crux": "Mirror image of the k-th largest: keep the k smallest offers in a max-heap (in Python, store negatives), so the top is the largest of the k cheapest, the k-th smallest.",
        "crux_keywords": ["max-heap", "negative", "size k", "top", "k smallest", "heapq", "mirror"],
        "hints": [
            "Which offers can ever be the answer later? Do you need to keep the expensive ones?",
            "Keep the k cheapest so far. You report the largest of them, so you want a max-heap. Python's heapq is a min-heap: push -price.",
            "A max-heap (negated min-heap) capped at size k.",
            "heap = []  # negatives\nfor x in offers:\n    if len(heap) < k: heappush(heap, -x)\n    elif x < -heap[0]: heapreplace(heap, -x)\n    out.append(-heap[0] if len(heap) == k else -1)",
        ],
        "solution": """
import heapq
def kth_cheapest(offers, k):
    heap = []
    out = []
    for x in offers:
        if len(heap) < k:
            heapq.heappush(heap, -x)
        elif x < -heap[0]:
            heapq.heapreplace(heap, -x)
        out.append(-heap[0] if len(heap) == k else -1)
    return out
""",
        "brute": """
def kth_cheapest(offers, k):
    out = []
    for i in range(len(offers)):
        s = sorted(offers[:i + 1])
        out.append(s[k - 1] if len(s) >= k else -1)
    return out
""",
        "rand": "lambda g: [g.ints(g.randint(0, 8), 0, 9), g.randint(1, 3)]",
        "tests": [
            {"args": [[9, 4, 7, 1, 8, 2], 2]},
            {"args": [[3, 2, 1], 3]},
            {"args": [[0, 0, 5], 2], "cat": "duplicates"},
            {"args": [[], 1], "cat": "edge"},
            {"args": [[6], 1], "cat": "edge"},
            {"gen": "[ints(100000, 0, 10**9, 312), 40]", "cat": "large", "size": "n = 100,000"},
        ],
        "pitfalls": [
            {
                "mistake": "boundary",
                "q": "You store negatives in the heap but forget to negate when reporting. offers = [9, 4], k = 2. What do you report after the second offer?",
                "options": ["-9 instead of 9", "4", "-4", "-1"],
                "answer": 0,
                "why": "The heap holds -9 and -4; the top (-9) is the max of the real values, but you must report -(-9) = 9.",
            },
        ],
    },
    # ---------------------------------------------------------------- family: repeatedly combine the extremes
    {
        "id": "heap-greedy-a",
        "family": "heap-greedy",
        "pattern": "heap",
        "pool": "practice",
        "title": "Rock Smasher",
        "difficulty": 2,
        "statement": """
A machine repeatedly takes the two **heaviest** rocks from `rocks` and smashes them together. If they weigh the same, both turn to dust.
Otherwise the lighter one turns to dust and the heavier one keeps the difference of the two weights. This repeats while at least two rocks remain.

Return the weight of the last rock, or `0` if none are left.

- `0 <= len(rocks) <= 50000`, `1 <= rocks[i] <= 10^9`
""",
        "fn": "last_rock",
        "params": ["rocks"],
        "clue": "repeatedly take the two biggest, put a result back",
        "crux": "You need the two largest over and over while new values keep being inserted, so a max-heap (negated min-heap in Python) makes each round O(log n) instead of re-sorting.",
        "crux_keywords": ["max-heap", "two largest", "repeatedly", "push", "pop", "negative", "log n"],
        "hints": [
            "Each round you need the two heaviest rocks, and sometimes you add a new rock back. Which structure handles 'give me the max' plus 'insert' quickly?",
            "A max-heap. Python's heapq is a min-heap, so store negative weights.",
            "Heap simulation: pop two, push the difference if nonzero.",
            "h = [-r for r in rocks]; heapify(h)\nwhile len(h) > 1:\n    a = -heappop(h); b = -heappop(h)\n    if a != b: heappush(h, -(a - b))\nreturn -h[0] if h else 0",
        ],
        "solution": """
import heapq
def last_rock(rocks):
    h = [-r for r in rocks]
    heapq.heapify(h)
    while len(h) > 1:
        a = -heapq.heappop(h)
        b = -heapq.heappop(h)
        if a != b:
            heapq.heappush(h, -(a - b))
    return -h[0] if h else 0
""",
        "brute": """
def last_rock(rocks):
    r = list(rocks)
    while len(r) > 1:
        r.sort()
        a = r.pop()
        b = r.pop()
        if a != b:
            r.append(a - b)
    return r[0] if r else 0
""",
        "rand": "lambda g: [g.ints(g.randint(0, 7), 1, 10)]",
        "tests": [
            {"args": [[2, 7, 4, 1, 8, 1]]},
            {"args": [[3, 3]]},
            {"args": [[10, 4, 4]]},
            {"args": [[]], "cat": "edge"},
            {"args": [[9]], "cat": "edge"},
            {"args": [[5, 5, 5, 5]], "cat": "duplicates"},
            {"gen": "[ints(50000, 1, 10**9, 321)]", "cat": "large", "size": "n = 50,000"},
        ],
    },
    {
        "id": "heap-greedy-b",
        "family": "heap-greedy",
        "pattern": "heap",
        "pool": "practice",
        "title": "Rope Joiner",
        "difficulty": 3,
        "statement": """
You must join all ropes in `ropes` into one. Joining two ropes of lengths `a` and `b` costs `a + b` and produces one rope of length `a + b`.
Return the minimum total cost. With one rope or none, the cost is `0`.

- `0 <= len(ropes) <= 50000`, `1 <= ropes[i] <= 10^6`
""",
        "fn": "min_join_cost",
        "params": ["ropes"],
        "clue": "repeatedly combine two pieces; minimize total cost",
        "crux": "Long ropes get paid for again every time they're part of a later join, so always join the two shortest ropes available. A min-heap hands you the two shortest each round.",
        "crux_keywords": ["two shortest", "min-heap", "greedy", "repeatedly", "pop", "push", "sum"],
        "hints": [
            "A rope's length is added to the cost every time it's involved in a join. Which ropes do you want involved as rarely as possible?",
            "Always join the two shortest ropes you currently have, then put the result back.",
            "Greedy with a min-heap (this is the Huffman coding idea).",
            "heapify(ropes); cost = 0\nwhile len(ropes) > 1:\n    a = heappop(ropes); b = heappop(ropes)\n    cost += a + b; heappush(ropes, a + b)\nreturn cost",
        ],
        "solution": """
import heapq
def min_join_cost(ropes):
    h = list(ropes)
    heapq.heapify(h)
    cost = 0
    while len(h) > 1:
        a = heapq.heappop(h)
        b = heapq.heappop(h)
        cost += a + b
        heapq.heappush(h, a + b)
    return cost
""",
        "brute": """
def min_join_cost(ropes):
    r = list(ropes)
    cost = 0
    while len(r) > 1:
        r.sort()
        a, b = r[0], r[1]
        r = r[2:] + [a + b]
        cost += a + b
    return cost
""",
        "rand": "lambda g: [g.ints(g.randint(0, 7), 1, 10)]",
        "tests": [
            {"args": [[4, 3, 2, 6]]},
            {"args": [[1, 2, 3, 4, 5]]},
            {"args": [[8, 8]], "cat": "duplicates"},
            {"args": [[]], "cat": "edge"},
            {"args": [[5]], "cat": "edge"},
            {"gen": "[ints(50000, 1, 10**6, 331)]", "cat": "large", "size": "n = 50,000"},
        ],
        "pitfalls": [
            {
                "mistake": "wrong_details",
                "q": "ropes = [4, 3, 2, 6]. You sort once and join left to right: (2+3), then +4, then +6. Is that always optimal?",
                "options": ["No: after a join the new rope may no longer be among the shortest, so re-pick each round", "Yes, sorting once is enough", "Only for even counts", "Yes, if lengths are distinct"],
                "answer": 0,
                "why": "With [1, 1, 1, 1], joining in a chain costs 2 + 3 + 4 = 9, but pairing (1+1) and (1+1) then joining costs 2 + 2 + 4 = 8. You must re-pick the two shortest every round.",
            },
        ],
    },
    # ---------------------------------------------------------------- family: greedy with regret (heap of past choices)
    {
        "id": "heap-regret-a",
        "family": "heap-regret",
        "pattern": "heap",
        "pool": "practice",
        "title": "Workshop Deadlines",
        "difficulty": 4,
        "statement": """
Each workshop job is `[duration, deadline]`. You work on one job at a time starting at time `0`, and a job counts only if it finishes by its deadline
(finishing exactly at the deadline is fine). Return the maximum number of jobs you can complete.

- `0 <= len(jobs) <= 50000`
- `1 <= duration <= deadline <= 10^7`
""",
        "fn": "max_jobs",
        "params": ["jobs"],
        "clue": "fit as many as possible before deadlines; swap out a worse earlier choice",
        "crux": "Take jobs in deadline order. Keep the chosen durations in a max-heap; if adding a job pushes the total past its deadline, drop the longest chosen job. Swapping the longest for a shorter one never hurts and frees the most time.",
        "crux_keywords": ["sort", "deadline", "max-heap", "longest", "drop", "swap", "total time", "greedy"],
        "hints": [
            "In what order should you even consider the jobs?",
            "Go through jobs by deadline. If taking the current job makes you late, you're over by some amount. Which already-chosen job is best to give up?",
            "Sort by deadline + max-heap of chosen durations; drop the longest when over time.",
            "sort jobs by deadline; heap = []; t = 0\nfor d, end in jobs:\n    heappush(heap, -d); t += d\n    if t > end: t += heappop(heap)  # removes the longest\nreturn len(heap)",
        ],
        "solution": """
import heapq
def max_jobs(jobs):
    heap = []
    t = 0
    for d, end in sorted(jobs, key=lambda j: j[1]):
        heapq.heappush(heap, -d)
        t += d
        if t > end:
            t += heapq.heappop(heap)
    return len(heap)
""",
        "brute": """
from itertools import combinations
def max_jobs(jobs):
    for size in range(len(jobs), 0, -1):
        for combo in combinations(jobs, size):
            t, ok = 0, True
            for d, end in sorted(combo, key=lambda j: j[1]):
                t += d
                if t > end:
                    ok = False
                    break
            if ok:
                return size
    return 0
""",
        "rand": "lambda g: [[[d, d + g.randint(0, 15)] for d in g.ints(g.randint(0, 8), 1, 6)]]",
        "tests": [
            {"args": [[[100, 200], [200, 1300], [1000, 1250], [2000, 3200]]]},
            {"args": [[[1, 2]]]},
            {"args": [[[3, 2], [4, 3]]], "cat": "constraint", "visible": False},
            {"args": [[[5, 5], [4, 6], [2, 6]]]},
            {"args": [[]], "cat": "edge"},
            {"args": [[[2, 2], [2, 2], [2, 2]]], "cat": "duplicates"},
            {"gen": "[[[d, d + s] for d, s in zip(ints(50000, 1, 100, 341), ints(50000, 0, 5000000, 342))]]", "cat": "large", "size": "n = 50,000"},
        ],
        "pitfalls": [
            {
                "mistake": "wrong_details",
                "q": "Jobs sorted by deadline: [5,5], [4,6], [2,6]. After taking [5,5], adding [4,6] makes you late (t = 9 > 6). What should you drop?",
                "options": ["The longest chosen job (5), leaving t = 4", "The newest job (4)", "Nothing; skip all future jobs", "Both jobs"],
                "answer": 0,
                "why": "Dropping the longest frees the most time while keeping the count the same. Then [2,6] also fits (t = 6), for 2 jobs total.",
            },
        ],
    },
    {
        "id": "heap-regret-b",
        "family": "heap-regret",
        "pattern": "heap",
        "pool": "practice",
        "title": "Charging Stops",
        "difficulty": 4,
        "statement": """
An electric car drives from position `0` to position `target`, starting with enough charge for `charge` miles (1 mile per unit). Charging stations are given as
`[position, miles]` sorted by position; stopping at one adds `miles` to the remaining range. Return the fewest stops needed to reach `target`, or `-1` if impossible.

- `1 <= target <= 10^9`, `0 <= charge <= 10^9`
- `0 <= len(stations) <= 20000`, `0 < position < target`, positions strictly increasing
""",
        "fn": "min_stops",
        "params": ["target", "charge", "stations"],
        "clue": "fewest refills; decide in hindsight which past option to use",
        "crux": "Drive as far as you can, remembering every station you passed. Only when you can't reach the next point do you 'go back in time' and take the biggest station you passed, using a max-heap. That greedy choice is never worse.",
        "crux_keywords": ["max-heap", "passed", "biggest", "when stuck", "hindsight", "greedy", "push", "pop"],
        "hints": [
            "Do you have to decide at each station whether to stop, or can you postpone that decision?",
            "Pretend you can retroactively stop at any station you've already passed. When you can't make it to the next station (or target), which past station should you have stopped at?",
            "Greedy + max-heap of the charges of stations you've passed.",
            "heap = []; reach = charge; stops = 0; i = 0\nwhile reach < target:\n    while i < n and stations[i][0] <= reach: push -miles; i += 1\n    if not heap: return -1\n    reach += -heappop(heap); stops += 1\nreturn stops",
        ],
        "solution": """
import heapq
def min_stops(target, charge, stations):
    heap = []
    reach = charge
    stops = 0
    i = 0
    while reach < target:
        while i < len(stations) and stations[i][0] <= reach:
            heapq.heappush(heap, -stations[i][1])
            i += 1
        if not heap:
            return -1
        reach += -heapq.heappop(heap)
        stops += 1
    return stops
""",
        "brute": """
def min_stops(target, charge, stations):
    n = len(stations)
    far = [charge] + [-1] * n  # far[k] = farthest reach using k stops
    for pos, miles in stations:
        for k in range(n - 1, -1, -1):
            if far[k] >= pos:
                far[k + 1] = max(far[k + 1], far[k] + miles)
    for k in range(n + 1):
        if far[k] >= target:
            return k
    return -1
""",
        "rand": "lambda g: (lambda t: [t, g.randint(1, 10), [[p, g.randint(1, 8)] for p in sorted(g.distinct(g.randint(0, min(6, t - 1)), 1, t - 1))]])(g.randint(2, 20))",
        "tests": [
            {"args": [100, 10, [[10, 60], [20, 30], [30, 30], [60, 40]]]},
            {"args": [100, 1, [[10, 100]]]},
            {"args": [1, 1, []], "cat": "edge"},
            {"args": [50, 50, [[25, 25]]], "cat": "edge"},
            {"args": [100, 50, [[25, 25], [50, 50]]], "cat": "constraint"},
            {"gen": "(lambda pos: [10**9, 50000, [[p, f] for p, f in zip(pos, ints(len(pos), 10000, 200000, 352))]])(sorted(distinct(20000, 1, 10**9 - 1, 351)))", "cat": "large", "size": "20,000 stations"},
        ],
        "pitfalls": [
            {
                "mistake": "misread",
                "q": "target = 100, charge = 50, a station at position 50. Can you use it?",
                "options": ["Yes: arriving with exactly 0 range left is allowed", "No: you run out exactly there", "Only if the station has more than 50 miles", "Never at the last station"],
                "answer": 0,
                "why": "Reaching a station exactly as range hits zero still counts (position <= reach). Watch whether a condition is < or <=.",
            },
        ],
    },
]
