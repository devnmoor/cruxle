PROBLEMS = [
    # ---------------------------------------------------------------- family: pair sum on sorted input
    {
        "id": "tp-pair-a",
        "family": "tp-pair",
        "pattern": "two_pointers",
        "pool": "practice",
        "title": "Locker Pair",
        "difficulty": 2,
        "statement": """
A row of lockers has numbers painted on them in non-decreasing order, stored in `nums`.
Return `True` if two *different* lockers have numbers that add up to exactly `target`, and `False` otherwise.

- `0 <= len(nums) <= 100000`
- `-10^9 <= nums[i], target <= 2 * 10^9`
""",
        "fn": "has_pair",
        "params": ["nums", "target"],
        "clue": "sorted + a pair that hits a target sum",
        "crux": "Because the list is sorted, a sum that's too small can only grow by moving the left pointer right, and a sum that's too big can only shrink by moving the right pointer left. Each step rules out a whole set of pairs, so one pass is enough.",
        "crux_keywords": ["sorted", "left", "right", "small", "big", "move", "pointer", "ends"],
        "hints": [
            "The list is sorted. If you add the smallest and the largest number and the sum is too small, which of the two could you swap out to make it bigger?",
            "If nums[lo] + nums[hi] < target, then nums[lo] can't pair with anything: hi is already the largest partner it has. So you can drop lo for good. The mirror argument drops hi when the sum is too big.",
            "Two pointers from opposite ends: lo starts at 0, hi at the last index, and they walk toward each other until they meet.",
            "lo, hi = 0, len(nums) - 1\nwhile lo < hi:\n    s = nums[lo] + nums[hi]\n    if s == target: return True\n    if s < target: lo += 1\n    else: hi -= 1\nreturn False",
        ],
        "solution": """
def has_pair(nums, target):
    lo, hi = 0, len(nums) - 1
    while lo < hi:
        s = nums[lo] + nums[hi]
        if s == target:
            return True
        if s < target:
            lo += 1
        else:
            hi -= 1
    return False
""",
        "brute": """
def has_pair(nums, target):
    for i in range(len(nums)):
        for j in range(i + 1, len(nums)):
            if nums[i] + nums[j] == target:
                return True
    return False
""",
        "rand": "lambda g: [g.sorted_ints(g.randint(0, 9), -8, 8), g.randint(-16, 16)]",
        "tests": [
            {"args": [[1, 3, 4, 6, 9], 10]},
            {"args": [[1, 3, 4, 6, 9], 2]},
            {"args": [[-4, -1, 2, 7], 1], "cat": "negatives"},
            {"args": [[], 5], "cat": "edge"},
            {"args": [[5], 10], "cat": "edge"},
            {"args": [[2, 2, 3], 4], "cat": "duplicates"},
            {"args": [[-5, -3, 0, 4], -8], "cat": "negatives"},
            {"args": [[1, 2, 3, 4, 5], 9]},
            {"gen": "[sorted_ints(100000, -10**9, 10**9, 11), 7]", "cat": "large", "size": "n = 100,000"},
            {"gen": "[[2 * x for x in sorted_ints(100000, -10**6, 10**6, 12)], 3]", "cat": "large", "size": "n = 100,000"},
        ],
        "pitfalls": [
            {
                "mistake": "boundary",
                "q": "Your loop is `while lo <= hi`. Which input makes it return the wrong answer?",
                "options": ["nums = [5], target = 10", "nums = [1, 9], target = 10", "nums = [], target = 0", "nums = [2, 8, 9], target = 11"],
                "answer": 0,
                "why": "When lo == hi you add 5 + 5 and use the same locker twice. The pointers must stay on different positions, so the loop runs while lo < hi.",
            },
            {
                "mistake": "wrong_pattern",
                "q": "Which detail is what lets two pointers replace checking every pair here?",
                "options": ["The numbers are sorted", "The numbers are integers", "There is a single target", "The list can be empty"],
                "answer": 0,
                "why": "Sorting tells you which pointer to move. On an unsorted list, moving a pointer doesn't predictably raise or lower the sum.",
            },
        ],
    },
    {
        "id": "tp-pair-b",
        "family": "tp-pair",
        "pattern": "two_pointers",
        "pool": "practice",
        "title": "Gift Budget",
        "difficulty": 2,
        "statement": """
Item prices are listed in non-decreasing order in `prices`. You want to buy two *different* items as a gift without going over `budget`.

Return the largest total price of two items that is at most `budget`, or `-1` if no two items fit.

- `0 <= len(prices) <= 100000`
- `1 <= prices[i], budget <= 2 * 10^9`
""",
        "fn": "best_pair",
        "params": ["prices", "budget"],
        "clue": "sorted + best pair under a limit",
        "crux": "Sorted prices let you start with the cheapest and the priciest. If the pair fits, it's the best partner the cheap item can get, so record it and move the left pointer; if it's over budget, the pricey item is useless with anything left, so move the right pointer.",
        "crux_keywords": ["sorted", "left", "right", "fits", "over", "budget", "move", "record"],
        "hints": [
            "Start with the cheapest and the most expensive item. If those two are over budget, can the most expensive item fit with anything?",
            "When prices[lo] + prices[hi] fits, every hi' < hi gives a smaller total with lo, so hi is lo's best partner. Record the sum and move on from lo.",
            "Two pointers from opposite ends, tracking the best total that fits.",
            "lo, hi, best = 0, len(prices) - 1, -1\nwhile lo < hi:\n    s = prices[lo] + prices[hi]\n    if s <= budget:\n        best = max(best, s); lo += 1\n    else:\n        hi -= 1\nreturn best",
        ],
        "solution": """
def best_pair(prices, budget):
    lo, hi = 0, len(prices) - 1
    best = -1
    while lo < hi:
        s = prices[lo] + prices[hi]
        if s <= budget:
            best = max(best, s)
            lo += 1
        else:
            hi -= 1
    return best
""",
        "brute": """
def best_pair(prices, budget):
    best = -1
    for i in range(len(prices)):
        for j in range(i + 1, len(prices)):
            s = prices[i] + prices[j]
            if s <= budget:
                best = max(best, s)
    return best
""",
        "rand": "lambda g: [g.sorted_ints(g.randint(0, 9), 1, 12), g.randint(1, 26)]",
        "tests": [
            {"args": [[1, 4, 6, 9, 12], 15]},
            {"args": [[5, 7, 20], 10]},
            {"args": [[2, 3, 5, 8], 100]},
            {"args": [[], 5], "cat": "edge"},
            {"args": [[4], 100], "cat": "edge"},
            {"args": [[3, 3, 8], 6], "cat": "duplicates"},
            {"args": [[1, 2], 3], "cat": "edge"},
            {"gen": "[sorted_ints(100000, 1, 10**9, 21), 10**9]", "cat": "large", "size": "n = 100,000"},
        ],
        "pitfalls": [
            {
                "mistake": "wrong_details",
                "q": "When `prices[lo] + prices[hi] <= budget`, why is it safe to move `lo` (not `hi`)?",
                "options": [
                    "Every smaller hi gives lo a smaller total, so lo's best partner is hi and it's already recorded",
                    "Because hi is always too expensive",
                    "Because prices have no duplicates",
                    "It isn't safe; you have to try both moves",
                ],
                "answer": 0,
                "why": "Moving a pointer is only safe when you've proven every pair it could still be part of is no better. Here, lo has already met its best partner.",
            },
        ],
    },
    # ---------------------------------------------------------------- family: widest container
    {
        "id": "tp-walls-a",
        "family": "tp-walls",
        "pattern": "two_pointers",
        "pool": "practice",
        "title": "Rain Barrel",
        "difficulty": 3,
        "statement": """
Wooden planks stand in a line at positions `0, 1, 2, ...` with heights `heights`. Pick two planks; with the ground they form a barrel that holds
`(distance between the planks) * (height of the shorter plank)` liters.

Return the most liters any barrel can hold. With fewer than two planks, return `0`.

- `0 <= len(heights) <= 100000`
- `0 <= heights[i] <= 10000`
""",
        "fn": "max_capacity",
        "params": ["heights"],
        "clue": "choose two ends; value limited by the shorter one",
        "crux": "Start with the widest pair. The shorter plank caps the capacity, and keeping it while moving the taller plank inward only loses width, so the shorter plank can be discarded: always move the shorter side inward.",
        "crux_keywords": ["shorter", "move", "inward", "widest", "cap", "limit", "taller", "width"],
        "hints": [
            "Begin with the first and last plank: the widest barrel. Which of the two planks is limiting how much it holds?",
            "If heights[lo] < heights[hi], any barrel that keeps plank lo and uses a plank closer than hi is narrower and still capped at heights[lo]. So plank lo has already had its best barrel.",
            "Two pointers from both ends; always move the pointer at the shorter plank.",
            "lo, hi, best = 0, n - 1, 0\nwhile lo < hi:\n    best = max(best, (hi - lo) * min(h[lo], h[hi]))\n    if h[lo] < h[hi]: lo += 1\n    else: hi -= 1\nreturn best",
        ],
        "solution": """
def max_capacity(heights):
    lo, hi = 0, len(heights) - 1
    best = 0
    while lo < hi:
        best = max(best, (hi - lo) * min(heights[lo], heights[hi]))
        if heights[lo] < heights[hi]:
            lo += 1
        else:
            hi -= 1
    return best
""",
        "brute": """
def max_capacity(heights):
    best = 0
    for i in range(len(heights)):
        for j in range(i + 1, len(heights)):
            best = max(best, (j - i) * min(heights[i], heights[j]))
    return best
""",
        "rand": "lambda g: [g.ints(g.randint(0, 9), 0, 9)]",
        "tests": [
            {"args": [[1, 8, 6, 2, 5, 4, 8, 3, 7]]},
            {"args": [[3, 1, 3]]},
            {"args": [[2, 5, 5, 2]]},
            {"args": [[]], "cat": "edge"},
            {"args": [[7]], "cat": "edge"},
            {"args": [[0, 0, 0]], "cat": "edge"},
            {"args": [[4, 4, 4, 4]], "cat": "duplicates"},
            {"gen": "[ints(100000, 0, 10000, 31)]", "cat": "large", "size": "n = 100,000"},
        ],
        "pitfalls": [
            {
                "mistake": "wrong_details",
                "q": "heights = [1, 8, 6, 2, 5, 4, 8, 3, 7]. With lo = 0 (height 1) and hi = 8 (height 7), which pointer should move?",
                "options": ["lo, because plank 0 is shorter", "hi, because plank 8 is taller", "Both", "Whichever is farther from the middle"],
                "answer": 0,
                "why": "The shorter plank caps every barrel it's in. Any barrel with plank 0 is at most 1 tall and narrower than this one, so plank 0 is done.",
            },
        ],
    },
    {
        "id": "tp-walls-b",
        "family": "tp-walls",
        "pattern": "two_pointers",
        "pool": "practice",
        "title": "Banner Towers",
        "difficulty": 3,
        "statement": """
Signal towers stand along a road at strictly increasing positions `pos` with heights `h` (tower `i` is at `pos[i]` with height `h[i]`).
A banner hung between towers `i < j` has area `(pos[j] - pos[i]) * min(h[i], h[j])`.

Return the largest possible banner area, or `0` if there are fewer than two towers.

- `0 <= len(pos) == len(h) <= 100000`
- `0 <= pos[i] <= 10^9`, `0 <= h[i] <= 10^6`
""",
        "fn": "biggest_banner",
        "params": ["pos", "h"],
        "clue": "two ends; area capped by the shorter tower",
        "crux": "Positions still increase from left to right, so the widest pair is the two end towers, and the same argument holds: the shorter tower caps every banner it's in, so drop it and move that side inward.",
        "crux_keywords": ["shorter", "move", "inward", "widest", "positions", "increase", "cap"],
        "hints": [
            "The towers aren't evenly spaced. Does that change which pair is the widest?",
            "Positions are strictly increasing, so moving a pointer inward still always shrinks the width. The shorter tower still caps the height.",
            "Same two-pointer move as the classic container: compare the two ends and move the shorter one.",
            "lo, hi, best = 0, n - 1, 0\nwhile lo < hi:\n    best = max(best, (pos[hi] - pos[lo]) * min(h[lo], h[hi]))\n    if h[lo] < h[hi]: lo += 1\n    else: hi -= 1\nreturn best",
        ],
        "solution": """
def biggest_banner(pos, h):
    lo, hi = 0, len(pos) - 1
    best = 0
    while lo < hi:
        best = max(best, (pos[hi] - pos[lo]) * min(h[lo], h[hi]))
        if h[lo] < h[hi]:
            lo += 1
        else:
            hi -= 1
    return best
""",
        "brute": """
def biggest_banner(pos, h):
    best = 0
    for i in range(len(pos)):
        for j in range(i + 1, len(pos)):
            best = max(best, (pos[j] - pos[i]) * min(h[i], h[j]))
    return best
""",
        "rand": "lambda g: (lambda n: [sorted(g.distinct(n, 0, 30)), g.ints(n, 0, 9)])(g.randint(0, 8))",
        "tests": [
            {"args": [[0, 2, 7, 10], [5, 9, 3, 6]]},
            {"args": [[1, 2, 3], [4, 4, 4]]},
            {"args": [[0, 100], [1, 50]]},
            {"args": [[], []], "cat": "edge"},
            {"args": [[5], [9]], "cat": "edge"},
            {"args": [[0, 1, 50, 51], [10, 10, 1, 10]]},
            {"gen": "[sorted(distinct(100000, 0, 10**9, 41)), ints(100000, 0, 10**6, 42)]", "cat": "large", "size": "n = 100,000"},
        ],
    },
    # ---------------------------------------------------------------- family: fix one, two pointers on the rest
    {
        "id": "tp-triples-a",
        "family": "tp-triples",
        "pattern": "two_pointers",
        "pool": "practice",
        "title": "Three-Course Calories",
        "difficulty": 4,
        "statement": """
A menu lists calorie counts `cal` (any order, may repeat). Pick three *different* dishes.
Return the total calories of the three dishes whose total is closest to `goal`. If two totals are equally close, return the smaller one.

- `3 <= len(cal) <= 800`
- `-10^6 <= cal[i], goal <= 10^6` (negative values are allowed, think "calories burned")
""",
        "fn": "closest_triple",
        "params": ["cal", "goal"],
        "clue": "three items + closest to a target (n up to ~1000)",
        "crux": "Sort, fix the first dish, and the other two become a two-pointer search on the rest: if the total is below the goal move the left pointer up, if above move the right pointer down. That turns O(n^3) into O(n^2).",
        "crux_keywords": ["sort", "fix", "first", "two pointers", "rest", "below", "above", "n^2"],
        "hints": [
            "If you fix one dish, what problem is left for the other two?",
            "After sorting, 'pick two from the rest with a total near goal - first' is the sorted pair-sum problem: move left if too small, right if too big.",
            "Sort + for each i, two pointers on i+1..n-1. Track the closest total (break ties toward the smaller total).",
            "a = sorted(cal); best = a[0]+a[1]+a[2]\nfor i in range(n-2):\n    lo, hi = i+1, n-1\n    while lo < hi:\n        s = a[i]+a[lo]+a[hi]\n        update best by (abs(s-goal), s)\n        if s < goal: lo += 1\n        elif s > goal: hi -= 1\n        else: return s\nreturn best",
        ],
        "solution": """
def closest_triple(cal, goal):
    a = sorted(cal)
    n = len(a)
    best = a[0] + a[1] + a[2]
    for i in range(n - 2):
        lo, hi = i + 1, n - 1
        while lo < hi:
            s = a[i] + a[lo] + a[hi]
            if (abs(s - goal), s) < (abs(best - goal), best):
                best = s
            if s < goal:
                lo += 1
            elif s > goal:
                hi -= 1
            else:
                return s
    return best
""",
        "brute": """
from itertools import combinations
def closest_triple(cal, goal):
    return min((sum(t) for t in combinations(cal, 3)), key=lambda s: (abs(s - goal), s))
""",
        "rand": "lambda g: [g.ints(g.randint(3, 8), -10, 10), g.randint(-20, 20)]",
        "tests": [
            {"args": [[-1, 2, 1, -4], 1]},
            {"args": [[0, 0, 0], 1]},
            {"args": [[1, 1, 1, 0], 100]},
            {"args": [[4, 0, 5, -5, 3, 3, 0, -4, -5], -2], "cat": "negatives"},
            {"args": [[1, 2, 4, 8], 10], "cat": "constraint"},
            {"args": [[10, 20, 30], 0], "cat": "edge"},
            {"args": [[2, 2, 2, 2], 6], "cat": "duplicates"},
            {"gen": "[ints(800, -10**6, 10**6, 51), 12345]", "cat": "large", "size": "n = 800"},
        ],
        "pitfalls": [
            {
                "mistake": "too_slow",
                "q": "Checking every triple of 800 dishes is about how many sums?",
                "options": ["About 85 million: too slow in Python", "About 640,000: fine", "About 2,400: fine", "Exactly 800"],
                "answer": 0,
                "why": "800 choose 3 is about 85 million. Fixing one dish and using two pointers on the rest is about 320,000 steps.",
            },
        ],
    },
    {
        "id": "tp-triples-b",
        "family": "tp-triples",
        "pattern": "two_pointers",
        "pool": "practice",
        "title": "Triangle Kits",
        "difficulty": 4,
        "statement": """
You have sticks with positive integer lengths `sticks` (any order, may repeat). Count the ways to choose three sticks at *different positions*
that form a triangle with positive area: the two shorter sides must add up to **more** than the longest side.

- `0 <= len(sticks) <= 1000`
- `1 <= sticks[i] <= 10^6`
""",
        "fn": "count_triangles",
        "params": ["sticks"],
        "clue": "count triples satisfying a sum inequality (n up to ~1000)",
        "crux": "Sort and fix the longest side. If the shortest plus the second-longest candidate already beats it, then every stick between them works too, so you add a whole batch (hi - lo) at once and move the right pointer.",
        "crux_keywords": ["sort", "longest", "fix", "batch", "count", "hi - lo", "between", "move"],
        "hints": [
            "After sorting, if a[i] + a[j] > a[k] for some i < j < k, what can you say about a[i+1] + a[j] > a[k]?",
            "Fix k as the longest side. With lo = 0 and hi = k-1: if a[lo] + a[hi] > a[k], then every lo' in [lo, hi) also works with hi. That's (hi - lo) triangles in one step.",
            "Sort; for each k from the end, run two pointers lo/hi on [0, k-1] and count in batches.",
            "a = sorted(sticks); count = 0\nfor k in range(n-1, 1, -1):\n    lo, hi = 0, k-1\n    while lo < hi:\n        if a[lo] + a[hi] > a[k]:\n            count += hi - lo; hi -= 1\n        else:\n            lo += 1\nreturn count",
        ],
        "solution": """
def count_triangles(sticks):
    a = sorted(sticks)
    count = 0
    for k in range(len(a) - 1, 1, -1):
        lo, hi = 0, k - 1
        while lo < hi:
            if a[lo] + a[hi] > a[k]:
                count += hi - lo
                hi -= 1
            else:
                lo += 1
    return count
""",
        "brute": """
from itertools import combinations
def count_triangles(sticks):
    count = 0
    for t in combinations(sticks, 3):
        x, y, z = sorted(t)
        if x + y > z:
            count += 1
    return count
""",
        "rand": "lambda g: [g.ints(g.randint(0, 9), 1, 12)]",
        "tests": [
            {"args": [[2, 2, 3, 4]]},
            {"args": [[4, 2, 3, 4]]},
            {"args": [[1, 2, 3]], "cat": "constraint"},
            {"args": [[]], "cat": "edge"},
            {"args": [[5, 5]], "cat": "edge"},
            {"args": [[3, 3, 3, 3]], "cat": "duplicates"},
            {"gen": "[ints(1000, 1, 10**6, 61)]", "cat": "large", "size": "n = 1,000"},
        ],
        "pitfalls": [
            {
                "mistake": "misread",
                "q": "Sticks [1, 2, 3]: is that a triangle under this problem's rule?",
                "options": ["No: 1 + 2 is not more than 3", "Yes: 1 + 2 equals 3", "Yes: any three sticks work", "Only if sorted"],
                "answer": 0,
                "why": "The rule is strictly greater. 1 + 2 = 3 makes a flat line with zero area. Re-read inequalities in the statement: > vs >= changes answers.",
            },
        ],
    },
    # ---------------------------------------------------------------- held-out assessment
    {
        "id": "as-tp-gap",
        "family": "as-tp-gap",
        "pattern": "two_pointers",
        "pool": "assessment",
        "title": "Gap Finder",
        "difficulty": 2,
        "statement": """
Readings are stored in non-decreasing order in `nums`. Given `k >= 0`, return `True` if there are two *different* positions `i` and `j`
with `nums[j] - nums[i] == k`, and `False` otherwise.

- `0 <= len(nums) <= 100000`
- `-10^9 <= nums[i] <= 10^9`, `0 <= k <= 2 * 10^9`
""",
        "fn": "has_gap",
        "params": ["nums", "k"],
        "clue": "sorted + pair with a target difference",
        "crux": "Both pointers move forward: if the gap is too small, advance the right pointer; if it's too big, advance the left one. Keep them on different positions.",
        "crux_keywords": ["sorted", "same direction", "gap", "small", "big", "advance", "different"],
        "hints": [
            "Think about a pair (i, j) with j ahead of i. If nums[j] - nums[i] is too small, which index should move?",
            "Too small: move j forward to widen the gap. Too big: move i forward to shrink it. Never let i == j.",
            "Two pointers moving in the same direction.",
            "i, j = 0, 1\nwhile j < n:\n    if i == j: j += 1; continue\n    d = nums[j] - nums[i]\n    if d == k: return True\n    if d < k: j += 1\n    else: i += 1\nreturn False",
        ],
        "solution": """
def has_gap(nums, k):
    i, j, n = 0, 1, len(nums)
    while j < n:
        if i == j:
            j += 1
            continue
        d = nums[j] - nums[i]
        if d == k:
            return True
        if d < k:
            j += 1
        else:
            i += 1
    return False
""",
        "brute": """
def has_gap(nums, k):
    for i in range(len(nums)):
        for j in range(len(nums)):
            if i != j and nums[j] - nums[i] == k:
                return True
    return False
""",
        "rand": "lambda g: [g.sorted_ints(g.randint(0, 8), -6, 6), g.randint(0, 8)]",
        "tests": [
            {"args": [[1, 3, 5, 8], 5]},
            {"args": [[1, 3, 5, 8], 6]},
            {"args": [[2, 2], 0], "cat": "duplicates"},
            {"args": [[1, 2, 3], 0], "cat": "edge"},
            {"args": [[], 1], "cat": "edge"},
            {"args": [[-7, -2, 4], 6], "cat": "negatives"},
            {"gen": "[sorted_ints(100000, -10**9, 10**9, 71), 999]", "cat": "large", "size": "n = 100,000"},
        ],
    },
]
