PROBLEMS = [
    # ---------------------------------------------------------------- family: longest window with a "no more than" rule
    {
        "id": "sw-distinct-a",
        "family": "sw-distinct",
        "pattern": "sliding_window",
        "pool": "practice",
        "title": "Unique Playlist",
        "difficulty": 2,
        "statement": """
A radio station's log `songs` lists the song id played each slot. Find the longest run of **consecutive** slots in which no song repeats, and return its length.

- `0 <= len(songs) <= 100000`
- `1 <= songs[i] <= 10^9`
""",
        "fn": "longest_unique",
        "params": ["songs"],
        "clue": "longest contiguous stretch with no repeats",
        "crux": "Keep a window with no repeats. When the new song is already inside the window, jump the left edge just past its previous position instead of restarting, so every slot enters and leaves the window once.",
        "crux_keywords": ["window", "left", "jump", "last seen", "repeat", "past", "contiguous"],
        "hints": [
            "If slots 3..9 have no repeats and slot 10 repeats the song from slot 6, where can the next valid run start?",
            "Remember where each song was last seen. When the new song was last seen inside the current window, move the left edge to one past that spot.",
            "Sliding window plus a hash map of last-seen positions.",
            "last = {}; start = best = 0\nfor i, s in enumerate(songs):\n    if s in last and last[s] >= start:\n        start = last[s] + 1\n    last[s] = i\n    best = max(best, i - start + 1)\nreturn best",
        ],
        "solution": """
def longest_unique(songs):
    last = {}
    start = best = 0
    for i, s in enumerate(songs):
        if s in last and last[s] >= start:
            start = last[s] + 1
        last[s] = i
        best = max(best, i - start + 1)
    return best
""",
        "brute": """
def longest_unique(songs):
    best = 0
    for i in range(len(songs)):
        seen = set()
        for j in range(i, len(songs)):
            if songs[j] in seen:
                break
            seen.add(songs[j])
        best = max(best, len(seen))
    return best
""",
        "rand": "lambda g: [g.ints(g.randint(0, 10), 1, 4)]",
        "tests": [
            {"args": [[1, 2, 3, 1, 2, 3, 4]]},
            {"args": [[5, 5, 5]]},
            {"args": [[1, 2, 1, 3, 4, 2]]},
            {"args": [[]], "cat": "edge"},
            {"args": [[42]], "cat": "edge"},
            {"args": [[1, 2, 3, 4, 1]], "cat": "duplicates"},
            {"args": [[2, 1, 2, 3, 1]], "cat": "duplicates"},
            {"gen": "[distinct(100000, 1, 10**9, 82)]", "cat": "large", "size": "n = 100,000"},
            {"gen": "[ints(100000, 1, 200000, 81)]", "cat": "large", "size": "n = 100,000"},
        ],
        "pitfalls": [
            {
                "mistake": "boundary",
                "q": "Your code sets `start = last[s] + 1` whenever `s` was seen before, even if that was long ago. Which log breaks it?",
                "options": ["[1, 2, 2, 1]", "[1, 2, 3]", "[5, 5]", "[]"],
                "answer": 0,
                "why": "At the final 1, the window already starts at index 2 (after the repeated 2). Its old position 0 is outside the window, so jumping to 0 + 1 moves start backward and counts [2, 2, 1] as unique. Only jump when last[s] >= start.",
            },
        ],
    },
    {
        "id": "sw-distinct-b",
        "family": "sw-distinct",
        "pattern": "sliding_window",
        "pool": "practice",
        "title": "Bead Strand",
        "difficulty": 3,
        "statement": """
A strand of beads has colors `beads`. You may cut out one **consecutive** piece. Return the length of the longest piece that uses at most `k` different colors.

- `0 <= len(beads) <= 100000`
- `1 <= beads[i] <= 10^9`, `0 <= k <= 100000`
""",
        "fn": "longest_k_colors",
        "params": ["beads", "k"],
        "clue": "longest contiguous piece with at most k kinds",
        "crux": "Grow the window to the right, counting colors in a hash map. When it holds more than k colors, shrink from the left until it's valid again. Each bead enters and leaves once.",
        "crux_keywords": ["window", "grow", "shrink", "left", "count", "at most k", "valid"],
        "hints": [
            "If a piece has too many colors, will making it longer ever fix that?",
            "Keep counts of colors in the current window. After adding a bead, while there are more than k colors, remove beads from the left (delete a color when its count hits 0).",
            "Variable-size sliding window with a counts map.",
            "count = {}; left = best = 0\nfor right, b in enumerate(beads):\n    count[b] = count.get(b, 0) + 1\n    while len(count) > k:\n        drop beads[left]; left += 1\n    best = max(best, right - left + 1)\nreturn best",
        ],
        "solution": """
def longest_k_colors(beads, k):
    count = {}
    left = best = 0
    for right, b in enumerate(beads):
        count[b] = count.get(b, 0) + 1
        while len(count) > k:
            c = beads[left]
            count[c] -= 1
            if count[c] == 0:
                del count[c]
            left += 1
        best = max(best, right - left + 1)
    return best
""",
        "brute": """
def longest_k_colors(beads, k):
    best = 0
    for i in range(len(beads)):
        seen = set()
        for j in range(i, len(beads)):
            seen.add(beads[j])
            if len(seen) > k:
                break
            best = max(best, j - i + 1)
    return best
""",
        "rand": "lambda g: [g.ints(g.randint(0, 10), 1, 4), g.randint(0, 3)]",
        "tests": [
            {"args": [[1, 2, 1, 2, 3], 2]},
            {"args": [[1, 2, 3, 4], 1]},
            {"args": [[4, 4, 1, 4, 2, 2, 2], 2]},
            {"args": [[], 2], "cat": "edge"},
            {"args": [[1, 2, 3], 0], "cat": "edge"},
            {"args": [[1, 2, 3], 5], "cat": "edge"},
            {"args": [[7, 7, 7, 7], 1], "cat": "duplicates"},
            {"gen": "[ints(100000, 1, 1000, 91), 900]", "cat": "large", "size": "n = 100,000"},
        ],
        "pitfalls": [
            {
                "mistake": "wrong_details",
                "q": "Your window count map has {red: 0, blue: 2} after shrinking. With k = 1, what goes wrong?",
                "options": ["len(count) is 2, so you keep shrinking a window that's already valid", "Nothing; zero counts are fine", "The window gets too long", "Python raises a KeyError"],
                "answer": 0,
                "why": "The number of colors is the number of keys. Delete a color when its count drops to zero, or track a separate 'distinct' counter.",
            },
        ],
    },
    # ---------------------------------------------------------------- family: fixed-size window
    {
        "id": "sw-fixed-a",
        "family": "sw-fixed",
        "pattern": "sliding_window",
        "pool": "practice",
        "title": "Best Streak Week",
        "difficulty": 1,
        "statement": """
`steps[i]` is how many steps you walked on day `i`. Return the largest total of any `k` **consecutive** days.

- `1 <= k <= len(steps) <= 100000`
- `0 <= steps[i] <= 100000`
""",
        "fn": "best_k_days",
        "params": ["steps", "k"],
        "clue": "every block of exactly k in a row",
        "crux": "Consecutive windows of size k share k-1 days. Slide the window by adding the day that enters and subtracting the day that leaves, instead of re-summing k days each time.",
        "crux_keywords": ["add", "subtract", "enters", "leaves", "slide", "running", "k"],
        "hints": [
            "Window days 0..k-1 and window days 1..k overlap a lot. What's the only difference between their sums?",
            "new_sum = old_sum + steps[i] - steps[i - k].",
            "Fixed-size sliding window with a running sum.",
            "s = sum(steps[:k]); best = s\nfor i in range(k, n):\n    s += steps[i] - steps[i - k]\n    best = max(best, s)\nreturn best",
        ],
        "solution": """
def best_k_days(steps, k):
    s = sum(steps[:k])
    best = s
    for i in range(k, len(steps)):
        s += steps[i] - steps[i - k]
        best = max(best, s)
    return best
""",
        "brute": """
def best_k_days(steps, k):
    return max(sum(steps[i:i + k]) for i in range(len(steps) - k + 1))
""",
        "rand": "lambda g: (lambda n: [g.ints(n, 0, 20), g.randint(1, n)])(g.randint(1, 9))",
        "tests": [
            {"args": [[3, 1, 4, 1, 5, 9, 2], 3]},
            {"args": [[10, 0, 0, 10], 2]},
            {"args": [[7, 7, 7], 3]},
            {"args": [[5], 1], "cat": "edge"},
            {"args": [[1, 2, 3, 4], 4], "cat": "edge"},
            {"args": [[0, 0, 0, 0], 2], "cat": "edge"},
            {"gen": "[ints(100000, 0, 30000, 101), 50000]", "cat": "large", "size": "n = 100,000, k = 50,000"},
        ],
        "pitfalls": [
            {
                "mistake": "boundary",
                "q": "A window of k days now ends at day i. Which day just dropped out of it?",
                "options": ["i - k", "i - k + 1", "i - 1", "k - i"],
                "answer": 0,
                "why": "The new window is days i-k+1..i, so day i-k is the one that falls out. Off-by-one here silently gives windows of size k+1 or k-1.",
            },
        ],
    },
    {
        "id": "sw-fixed-b",
        "family": "sw-fixed",
        "pattern": "sliding_window",
        "pool": "practice",
        "title": "Quiet Hours",
        "difficulty": 2,
        "statement": """
`readings[i]` is the noise level in hour `i`. For every block of `k` **consecutive** hours, count the readings strictly above `limit`.
Return the smallest such count over all blocks.

- `1 <= k <= len(readings) <= 100000`
- `0 <= readings[i], limit <= 1000`
""",
        "fn": "quietest_window",
        "params": ["readings", "k", "limit"],
        "clue": "every block of k consecutive hours",
        "crux": "Turn each hour into 1 (loud) or 0 (quiet); then it's a fixed-size window sum: add the hour that enters, subtract the hour that leaves.",
        "crux_keywords": ["fixed", "window", "add", "subtract", "enters", "leaves", "loud", "count"],
        "hints": [
            "Does the actual noise value matter, or only whether it's above the limit?",
            "Map each hour to 1 if it's loud, 0 otherwise. Now you want the k-block with the smallest sum.",
            "Fixed-size sliding window with a running count.",
            "loud = [1 if r > limit else 0 for r in readings]\nc = sum(loud[:k]); best = c\nfor i in range(k, n):\n    c += loud[i] - loud[i - k]; best = min(best, c)\nreturn best",
        ],
        "solution": """
def quietest_window(readings, k, limit):
    loud = [1 if r > limit else 0 for r in readings]
    c = sum(loud[:k])
    best = c
    for i in range(k, len(loud)):
        c += loud[i] - loud[i - k]
        best = min(best, c)
    return best
""",
        "brute": """
def quietest_window(readings, k, limit):
    return min(sum(1 for r in readings[i:i + k] if r > limit) for i in range(len(readings) - k + 1))
""",
        "rand": "lambda g: (lambda n: [g.ints(n, 0, 10), g.randint(1, n), g.randint(0, 10)])(g.randint(1, 9))",
        "tests": [
            {"args": [[50, 80, 90, 20, 10, 85], 3, 60]},
            {"args": [[1, 2, 3], 1, 0]},
            {"args": [[70, 70, 70, 70], 2, 70], "cat": "constraint"},
            {"args": [[9], 1, 5], "cat": "edge"},
            {"args": [[100, 0, 100], 3, 50], "cat": "edge"},
            {"gen": "[ints(100000, 0, 100, 111), 40000, 70]", "cat": "large", "size": "n = 100,000, k = 40,000"},
        ],
        "pitfalls": [
            {
                "mistake": "misread",
                "q": "limit = 70 and a reading is exactly 70. Does it count as loud?",
                "options": ["No: only readings strictly above 70", "Yes: 70 reaches the limit", "Only if the next reading is loud", "It depends on k"],
                "answer": 0,
                "why": "'Strictly above' means >, not >=. Constraint words like strictly, at most, and at least are easy to skim past.",
            },
        ],
    },
    # ---------------------------------------------------------------- family: shortest window that satisfies a goal
    {
        "id": "sw-short-a",
        "family": "sw-short",
        "pattern": "sliding_window",
        "pool": "practice",
        "title": "Fuel Run",
        "difficulty": 3,
        "statement": """
Fuel depots along a highway hold `fuel[i]` liters (all **positive**). Return the length of the shortest run of **consecutive** depots
holding at least `need` liters in total, or `0` if no run is enough.

- `0 <= len(fuel) <= 100000`
- `1 <= fuel[i] <= 10^4`, `1 <= need <= 10^9`
""",
        "fn": "shortest_run",
        "params": ["fuel", "need"],
        "clue": "shortest contiguous run reaching a total (all positive)",
        "crux": "Because every value is positive, extending a window only increases its total and shrinking only decreases it. So expand right until the total is enough, then shrink from the left as far as it stays enough, recording the length.",
        "crux_keywords": ["positive", "expand", "shrink", "left", "enough", "while", "shortest"],
        "hints": [
            "Once a run from depot L to depot R holds enough fuel, is there any reason to keep extending it to the right?",
            "When the window total is >= need, record its length, then drop depots from the left while it's still enough. Positivity guarantees this never skips a better answer.",
            "Variable-size sliding window: expand right, shrink left while valid.",
            "total = left = 0; best = inf\nfor right, f in enumerate(fuel):\n    total += f\n    while total >= need:\n        best = min(best, right - left + 1)\n        total -= fuel[left]; left += 1\nreturn 0 if best is inf else best",
        ],
        "solution": """
def shortest_run(fuel, need):
    best = len(fuel) + 1
    total = left = 0
    for right, f in enumerate(fuel):
        total += f
        while total >= need:
            best = min(best, right - left + 1)
            total -= fuel[left]
            left += 1
    return 0 if best == len(fuel) + 1 else best
""",
        "brute": """
def shortest_run(fuel, need):
    best = 0
    for i in range(len(fuel)):
        total = 0
        for j in range(i, len(fuel)):
            total += fuel[j]
            if total >= need:
                if best == 0 or j - i + 1 < best:
                    best = j - i + 1
                break
    return best
""",
        "rand": "lambda g: [g.ints(g.randint(0, 9), 1, 6), g.randint(1, 20)]",
        "tests": [
            {"args": [[2, 3, 1, 2, 4, 3], 7]},
            {"args": [[1, 4, 4], 4]},
            {"args": [[1, 1, 1, 1], 11]},
            {"args": [[], 3], "cat": "edge"},
            {"args": [[5], 5], "cat": "edge"},
            {"args": [[1, 2, 3, 4, 5], 15], "cat": "edge"},
            {"gen": "[ints(100000, 1, 100, 121), 1000000]", "cat": "large", "size": "n = 100,000"},
        ],
        "pitfalls": [
            {
                "mistake": "wrong_pattern",
                "q": "If some depots could hold a negative amount, would expand-then-shrink still work?",
                "options": ["No: shrinking could raise the total, so the window logic breaks", "Yes, always", "Yes, if you sort first", "Only for even lengths"],
                "answer": 0,
                "why": "The window trick depends on monotonic totals. With negatives you'd reach for prefix sums plus another structure. Always check the 'all positive' constraint.",
            },
        ],
    },
    {
        "id": "sw-short-b",
        "family": "sw-short",
        "pattern": "sliding_window",
        "pool": "practice",
        "title": "Every Flavor",
        "difficulty": 3,
        "statement": """
An ice-cream conveyor carries scoops with flavor ids `flavors`, each between `0` and `m - 1`. Return the length of the shortest run of
**consecutive** scoops that contains every one of the `m` flavors at least once, or `0` if that's impossible.

- `0 <= len(flavors) <= 100000`
- `1 <= m <= 100000`
""",
        "fn": "shortest_all_flavors",
        "params": ["flavors", "m"],
        "clue": "shortest contiguous run that covers everything",
        "crux": "Expand right until the window holds every flavor, then shrink from the left while it still does, recording the length. Track how many flavors have a nonzero count so the 'holds everything' check is O(1).",
        "crux_keywords": ["expand", "shrink", "left", "every", "count", "covered", "while", "shortest"],
        "hints": [
            "Once a window holds all m flavors, can you make it shorter from the left without losing one?",
            "Keep a count per flavor and a number `have` of flavors with count > 0. While have == m, record the length and drop the leftmost scoop.",
            "Variable-size sliding window with counts (the classic minimum covering window).",
            "count = [0]*m; have = left = 0; best = inf\nfor right, f in enumerate(flavors):\n    if count[f] == 0: have += 1\n    count[f] += 1\n    while have == m:\n        best = min(best, right-left+1)\n        remove flavors[left]; left += 1\nreturn 0 if best is inf else best",
        ],
        "solution": """
def shortest_all_flavors(flavors, m):
    count = [0] * m
    have = left = 0
    best = len(flavors) + 1
    for right, f in enumerate(flavors):
        if count[f] == 0:
            have += 1
        count[f] += 1
        while have == m:
            best = min(best, right - left + 1)
            g = flavors[left]
            count[g] -= 1
            if count[g] == 0:
                have -= 1
            left += 1
    return 0 if best == len(flavors) + 1 else best
""",
        "brute": """
def shortest_all_flavors(flavors, m):
    best = 0
    for i in range(len(flavors)):
        seen = set()
        for j in range(i, len(flavors)):
            seen.add(flavors[j])
            if len(seen) == m:
                if best == 0 or j - i + 1 < best:
                    best = j - i + 1
                break
    return best
""",
        "rand": "lambda g: (lambda m: [g.ints(g.randint(0, 10), 0, m - 1), m])(g.randint(1, 4))",
        "tests": [
            {"args": [[0, 1, 1, 2, 0, 2, 1], 3]},
            {"args": [[2, 2, 0, 0], 3]},
            {"args": [[1, 0], 2]},
            {"args": [[], 1], "cat": "edge"},
            {"args": [[0], 1], "cat": "edge"},
            {"args": [[0, 0, 0, 1, 1, 1], 2], "cat": "duplicates"},
            {"gen": "[ints(100000, 0, 499, 131), 500]", "cat": "large", "size": "n = 100,000, m = 500"},
        ],
    },
    # ---------------------------------------------------------------- held-out assessment
    {
        "id": "as-sw-repair",
        "family": "as-sw-repair",
        "pattern": "sliding_window",
        "pool": "assessment",
        "title": "Repair Crew",
        "difficulty": 2,
        "statement": """
Streetlights along a road are `1` (working) or `0` (broken) in `lights`. A crew can repair at most `k` broken lights.
Return the length of the longest stretch of **consecutive** working lights you can have after the repairs.

- `0 <= len(lights) <= 100000`
- `0 <= k <= len(lights)`
""",
        "fn": "longest_lit",
        "params": ["lights", "k"],
        "clue": "longest contiguous stretch with at most k bad items",
        "crux": "Find the longest window containing at most k zeros: expand right, and when the zero count exceeds k, shrink from the left.",
        "crux_keywords": ["window", "zeros", "at most k", "shrink", "expand", "left"],
        "hints": [
            "Rephrase: you want the longest stretch that contains at most k broken lights.",
            "Count zeros in the window; when it exceeds k, move the left edge until it doesn't.",
            "Variable-size sliding window.",
            "zeros = left = best = 0\nfor right, x in enumerate(lights):\n    zeros += x == 0\n    while zeros > k:\n        zeros -= lights[left] == 0; left += 1\n    best = max(best, right - left + 1)\nreturn best",
        ],
        "solution": """
def longest_lit(lights, k):
    zeros = left = best = 0
    for right, x in enumerate(lights):
        if x == 0:
            zeros += 1
        while zeros > k:
            if lights[left] == 0:
                zeros -= 1
            left += 1
        best = max(best, right - left + 1)
    return best
""",
        "brute": """
def longest_lit(lights, k):
    best = 0
    for i in range(len(lights)):
        zeros = 0
        for j in range(i, len(lights)):
            zeros += lights[j] == 0
            if zeros > k:
                break
            best = max(best, j - i + 1)
    return best
""",
        "rand": "lambda g: [g.ints(g.randint(0, 10), 0, 1), g.randint(0, 3)]",
        "tests": [
            {"args": [[1, 1, 0, 0, 1, 1, 1, 0, 1], 1]},
            {"args": [[0, 0, 1, 1, 0, 0, 1, 1, 1, 0, 1, 1, 0, 0, 0, 1, 1, 1, 1], 3]},
            {"args": [[0, 0, 0], 0], "cat": "edge"},
            {"args": [[], 0], "cat": "edge"},
            {"args": [[0, 1, 0], 3], "cat": "edge"},
            {"gen": "[ints(100000, 0, 1, 141), 3000]", "cat": "large", "size": "n = 100,000"},
        ],
    },
]
