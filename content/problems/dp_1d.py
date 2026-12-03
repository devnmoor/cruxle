PROBLEMS = [
    # ---------------------------------------------------------------- family: take-or-skip with a gap rule
    {
        "id": "dp-skip-a",
        "family": "dp-skip",
        "pattern": "dp_1d",
        "pool": "practice",
        "title": "Porch Lights",
        "difficulty": 2,
        "statement": """
Houses on a street will pay `pay[i]` dollars to have their porch light fixed. The electrician won't fix two **adjacent** houses on the same day.
Return the most money she can earn in one day.

- `0 <= len(pay) <= 100000`, `0 <= pay[i] <= 10^4`
""",
        "fn": "best_route",
        "params": ["pay"],
        "clue": "maximize a total, can't take two neighbors",
        "crux": "For each house there are only two choices: skip it (keep the best up to the previous house) or fix it (its pay plus the best up to two houses back). best[i] = max(best[i-1], pay[i] + best[i-2]), and you only need the last two values.",
        "crux_keywords": ["skip", "take", "best[i-1]", "best[i-2]", "max", "previous", "two back", "state"],
        "hints": [
            "Suppose you already know the best total for the first i houses and for the first i-1 houses. What are your options at house i?",
            "Either skip house i (total = best up to i-1) or fix it (pay[i] + best up to i-2, since i-1 must be skipped).",
            "1-D DP: best[i] = max(best[i-1], pay[i] + best[i-2]); keep two rolling variables.",
            "prev2 = prev1 = 0\nfor p in pay:\n    prev2, prev1 = prev1, max(prev1, prev2 + p)\nreturn prev1",
        ],
        "solution": """
def best_route(pay):
    prev2 = prev1 = 0
    for p in pay:
        prev2, prev1 = prev1, max(prev1, prev2 + p)
    return prev1
""",
        "brute": """
def best_route(pay):
    def go(i):
        if i >= len(pay):
            return 0
        return max(go(i + 1), pay[i] + go(i + 2))
    return go(0)
""",
        "rand": "lambda g: [g.ints(g.randint(0, 9), 0, 9)]",
        "tests": [
            {"args": [[1, 2, 3, 1]]},
            {"args": [[2, 7, 9, 3, 1]]},
            {"args": [[2, 1, 1, 2]]},
            {"args": [[]], "cat": "edge"},
            {"args": [[5]], "cat": "edge"},
            {"args": [[4, 4, 4, 4, 4]], "cat": "duplicates"},
            {"gen": "[ints(100000, 0, 10**4, 421)]", "cat": "large", "size": "n = 100,000"},
        ],
        "pitfalls": [
            {
                "mistake": "wrong_pattern",
                "q": "pay = [2, 1, 1, 2]. A greedy 'take every other house starting from the richest' approach gives 3. What's the real best?",
                "options": ["4 (first and last houses)", "3", "6", "2"],
                "answer": 0,
                "why": "The best set can skip two in a row. Greedy rules can't see that; the DP compares both choices at every house.",
            },
        ],
    },
    {
        "id": "dp-skip-b",
        "family": "dp-skip",
        "pattern": "dp_1d",
        "pool": "practice",
        "title": "Shift Picker",
        "difficulty": 3,
        "statement": """
A gig app offers shifts in order; shift `i` pays `pay[i]`. After working a shift you must rest for the **next two** shifts.
Return the most you can earn.

- `0 <= len(pay) <= 100000`, `0 <= pay[i] <= 10^4`
""",
        "fn": "best_shifts",
        "params": ["pay"],
        "clue": "take-or-skip with a cooldown",
        "crux": "Same take-or-skip DP, with a longer reach: working shift i means the last shift you could have worked is i-3, so best[i] = max(best[i-1], pay[i] + best[i-3]).",
        "crux_keywords": ["skip", "take", "best[i-1]", "best[i-3]", "max", "cooldown", "rest", "three back"],
        "hints": [
            "If you work shift i, which earlier shifts are off-limits?",
            "Shifts i-1 and i-2 must be rest. So working i adds pay[i] to the best total up to shift i-3.",
            "1-D DP: best[i] = max(best[i-1], pay[i] + best[i-3]).",
            "best = [0] * (n + 1)\nfor i in range(1, n + 1):\n    take = pay[i-1] + (best[i-3] if i >= 3 else 0)\n    best[i] = max(best[i-1], take)\nreturn best[n]",
        ],
        "solution": """
def best_shifts(pay):
    n = len(pay)
    best = [0] * (n + 1)
    for i in range(1, n + 1):
        take = pay[i - 1] + (best[i - 3] if i >= 3 else 0)
        best[i] = max(best[i - 1], take)
    return best[n]
""",
        "brute": """
def best_shifts(pay):
    def go(i):
        if i >= len(pay):
            return 0
        return max(go(i + 1), pay[i] + go(i + 3))
    return go(0)
""",
        "rand": "lambda g: [g.ints(g.randint(0, 10), 0, 9)]",
        "tests": [
            {"args": [[5, 1, 1, 5]]},
            {"args": [[3, 9, 2, 8, 4]]},
            {"args": [[1, 2, 3]]},
            {"args": [[]], "cat": "edge"},
            {"args": [[7]], "cat": "edge"},
            {"args": [[6, 6, 6, 6, 6, 6, 6]], "cat": "duplicates"},
            {"gen": "[ints(100000, 0, 10**4, 431)]", "cat": "large", "size": "n = 100,000"},
        ],
        "pitfalls": [
            {
                "mistake": "boundary",
                "q": "Your code reuses the porch-lights rule, best[i-2], instead of best[i-3]. pay = [5, 1, 5]. What does it return?",
                "options": ["10 instead of 5", "5", "11", "It crashes"],
                "answer": 0,
                "why": "After shift 0 you must rest through shifts 1 and 2, so 5 + 5 is illegal. Reaching only two back allows that pair; the reach has to match the rest rule.",
            },
        ],
    },
    # ---------------------------------------------------------------- family: count the ways
    {
        "id": "dp-ways-a",
        "family": "dp-ways",
        "pattern": "dp_1d",
        "pool": "practice",
        "title": "Stair Hops",
        "difficulty": 2,
        "statement": """
A kid climbs a staircase with `n` steps, starting on the ground (step 0). Each hop climbs a number of steps from the list `hops` (distinct positive integers).
Return the number of different hop sequences that land **exactly** on step `n`, modulo `1_000_000_007`. Order matters, and for `n = 0` the answer is `1`.

- `0 <= n <= 100000`, `1 <= len(hops) <= 10`, `1 <= hops[i] <= 100`
""",
        "fn": "count_climbs",
        "params": ["n", "hops"],
        "clue": "number of ways to reach a total with ordered steps",
        "crux": "Every way to reach step i ends with some last hop h, coming from step i-h. So ways[i] = sum of ways[i-h] over all hops, built up from ways[0] = 1.",
        "crux_keywords": ["ways[i]", "sum", "last hop", "i - h", "ways[0] = 1", "build up", "mod"],
        "hints": [
            "Think about the very last hop that lands on step n. Where could the kid have been just before it?",
            "If the last hop was h, the kid was on step n - h. So the number of ways to reach n is the sum, over hops h, of the ways to reach n - h.",
            "1-D DP over steps: ways[0] = 1, ways[i] = sum(ways[i - h]) mod 1e9+7.",
            "ways = [0] * (n + 1); ways[0] = 1\nfor i in range(1, n + 1):\n    ways[i] = sum(ways[i - h] for h in hops if h <= i) % MOD\nreturn ways[n]",
        ],
        "solution": """
def count_climbs(n, hops):
    MOD = 1_000_000_007
    ways = [0] * (n + 1)
    ways[0] = 1
    for i in range(1, n + 1):
        ways[i] = sum(ways[i - h] for h in hops if h <= i) % MOD
    return ways[n]
""",
        "brute": """
def count_climbs(n, hops):
    def go(i):
        if i == n:
            return 1
        return sum(go(i + h) for h in hops if i + h <= n)
    return go(0) % 1_000_000_007
""",
        "rand": "lambda g: [g.randint(0, 12), sorted(g.distinct(g.randint(1, 3), 1, 4))]",
        "tests": [
            {"args": [4, [1, 2]]},
            {"args": [5, [2, 3]]},
            {"args": [7, [3]]},
            {"args": [0, [1, 2]], "cat": "edge"},
            {"args": [1, [2]], "cat": "edge"},
            {"args": [10, [1, 3, 5]]},
            {"gen": "[100000, [1, 3, 4, 7]]", "cat": "large", "size": "n = 100,000"},
        ],
        "pitfalls": [
            {
                "mistake": "boundary",
                "q": "Your table starts with ways[0] = 0. What does every answer become?",
                "options": ["0, because nothing ever gets counted", "Off by one", "Correct anyway", "Too large"],
                "answer": 0,
                "why": "There's exactly one way to be on the ground before hopping: do nothing. That 1 is the seed every count is built from.",
            },
        ],
    },
    {
        "id": "dp-ways-b",
        "family": "dp-ways",
        "pattern": "dp_1d",
        "pool": "practice",
        "title": "Decode Signals",
        "difficulty": 3,
        "statement": """
A radio sends letters as numbers: `A = 1`, `B = 2`, ..., `Z = 26`, with no separators, so `"226"` could be `BZ`, `VF` or `BBF`.
Given a digit string `signal`, return how many ways it can be decoded, modulo `1_000_000_007`. A piece can't have a leading zero (`"06"` is invalid), and `"0"` alone is invalid.

- `1 <= len(signal) <= 100000`
""",
        "fn": "count_decodings",
        "params": ["signal"],
        "clue": "number of ways to split a string into valid pieces",
        "crux": "The last piece of any decoding is either one digit or two digits. So ways[i] = ways[i-1] (if the last digit is 1-9) + ways[i-2] (if the last two digits form 10-26), starting from ways[0] = 1.",
        "crux_keywords": ["last piece", "one digit", "two digits", "ways[i-1]", "ways[i-2]", "10-26", "zero", "ways[0] = 1"],
        "hints": [
            "Look at the end of the string. How long can the final letter's code be?",
            "Either the last single digit is a letter (1-9), or the last two digits are a letter (10-26). Count decodings of what's left in each case.",
            "1-D DP over prefixes: ways[i] depends on ways[i-1] and ways[i-2].",
            "ways = [1] + [0] * n\nfor i in range(1, n + 1):\n    if s[i-1] != '0': ways[i] += ways[i-1]\n    if i >= 2 and 10 <= int(s[i-2:i]) <= 26: ways[i] += ways[i-2]\n    ways[i] %= MOD\nreturn ways[n]",
        ],
        "solution": """
def count_decodings(signal):
    MOD = 1_000_000_007
    n = len(signal)
    ways = [1] + [0] * n
    for i in range(1, n + 1):
        if signal[i - 1] != "0":
            ways[i] += ways[i - 1]
        if i >= 2 and 10 <= int(signal[i - 2:i]) <= 26:
            ways[i] += ways[i - 2]
        ways[i] %= MOD
    return ways[n]
""",
        "brute": """
def count_decodings(signal):
    def go(i):
        if i == len(signal):
            return 1
        total = 0
        if signal[i] != "0":
            total += go(i + 1)
            if i + 1 < len(signal) and int(signal[i:i + 2]) <= 26:
                total += go(i + 2)
        return total
    return go(0) % 1_000_000_007
""",
        "rand": "lambda g: [g.letters(g.randint(1, 8), '0123456')]",
        "tests": [
            {"args": ["12"]},
            {"args": ["226"]},
            {"args": ["06"], "cat": "constraint"},
            {"args": ["0"], "cat": "edge"},
            {"args": ["10"], "cat": "edge"},
            {"args": ["2101"]},
            {"args": ["1111111"]},
            {"gen": "[letters(100000, '1212', 441)]", "cat": "large", "size": "n = 100,000"},
        ],
        "pitfalls": [
            {
                "mistake": "boundary",
                "q": "signal = '10'. Your code always adds ways[i-1] for the last single digit. What do you return?",
                "options": ["2 instead of 1", "1", "0", "It crashes"],
                "answer": 0,
                "why": "'0' can't be decoded on its own, so the single-digit option only applies when the digit is 1-9. Zeros are the classic edge case here.",
            },
        ],
    },
    # ---------------------------------------------------------------- family: fewest pieces to make a total
    {
        "id": "dp-min-a",
        "family": "dp-min",
        "pattern": "dp_1d",
        "pool": "practice",
        "title": "Exact Change",
        "difficulty": 3,
        "statement": """
A vending machine has unlimited coins of the values in `coins`. Return the fewest coins that add up to exactly `amount`, or `-1` if it can't be done.
For `amount = 0` the answer is `0`.

- `1 <= len(coins) <= 12`, `1 <= coins[i] <= 10^4`
- `0 <= amount <= 50000`
""",
        "fn": "fewest_coins",
        "params": ["coins", "amount"],
        "clue": "fewest pieces to reach an exact total",
        "crux": "The last coin used is some c, and the rest is the best way to make amount - c. So fewest[x] = 1 + min(fewest[x - c]) over coins, built from fewest[0] = 0. Greedy (biggest coin first) can fail.",
        "crux_keywords": ["fewest[x]", "1 +", "min", "x - c", "last coin", "fewest[0] = 0", "greedy fails", "build"],
        "hints": [
            "Does always taking the biggest coin that fits work for coins [1, 3, 4] and amount 6?",
            "Greedy gives 4+1+1 (3 coins), but 3+3 is 2. Instead: the last coin is some c; the rest must be the fewest coins for amount - c.",
            "1-D DP over amounts: fewest[x] = 1 + min(fewest[x - c]).",
            "INF = amount + 1\nfewest = [0] + [INF] * amount\nfor x in range(1, amount + 1):\n    for c in coins:\n        if c <= x: fewest[x] = min(fewest[x], fewest[x - c] + 1)\nreturn -1 if fewest[amount] == INF else fewest[amount]",
        ],
        "solution": """
def fewest_coins(coins, amount):
    INF = amount + 1
    fewest = [0] + [INF] * amount
    for x in range(1, amount + 1):
        for c in coins:
            if c <= x and fewest[x - c] + 1 < fewest[x]:
                fewest[x] = fewest[x - c] + 1
    return -1 if fewest[amount] == INF else fewest[amount]
""",
        "brute": """
def fewest_coins(coins, amount):
    def go(x):
        if x == 0:
            return 0
        best = None
        for c in coins:
            if c <= x:
                r = go(x - c)
                if r is not None and (best is None or r + 1 < best):
                    best = r + 1
        return best
    r = go(amount)
    return -1 if r is None else r
""",
        "rand": "lambda g: [sorted(g.distinct(g.randint(1, 3), 1, 7)), g.randint(0, 15)]",
        "tests": [
            {"args": [[1, 3, 4], 6]},
            {"args": [[2], 3]},
            {"args": [[1, 2, 5], 11]},
            {"args": [[7], 0], "cat": "edge"},
            {"args": [[5, 10], 1], "cat": "edge"},
            {"args": [[186, 419, 83, 408], 6249]},
            {"gen": "[[7, 13, 29, 31, 57, 101], 50000]", "cat": "large", "size": "amount = 50,000"},
        ],
        "pitfalls": [
            {
                "mistake": "wrong_pattern",
                "q": "coins = [1, 3, 4], amount = 6. What does 'always take the largest coin that fits' return?",
                "options": ["3 coins (4 + 1 + 1), but 2 coins (3 + 3) is best", "2 coins", "-1", "6 coins"],
                "answer": 0,
                "why": "Greedy works for some coin systems but not all. 'Fewest pieces' with arbitrary sizes is a DP signal.",
            },
        ],
    },
    {
        "id": "dp-min-b",
        "family": "dp-min",
        "pattern": "dp_1d",
        "pool": "practice",
        "title": "Square Tiles",
        "difficulty": 3,
        "statement": """
A tiler only has square tile sets: a set of size `k` covers exactly `k * k` square feet (any `k >= 1`, unlimited supply).
Return the fewest sets whose areas add up to exactly `n` square feet.

- `1 <= n <= 5000`
""",
        "fn": "fewest_squares",
        "params": ["n"],
        "clue": "fewest pieces from a menu of sizes to reach a total",
        "crux": "It's exact change where the coins are the perfect squares 1, 4, 9, ...: fewest[x] = 1 + min(fewest[x - k*k]) over squares up to x, built from fewest[0] = 0.",
        "crux_keywords": ["squares", "coins", "fewest[x]", "1 +", "min", "x - k*k", "fewest[0] = 0"],
        "hints": [
            "Does 'use the biggest square that fits' work for n = 12?",
            "Greedy gives 9 + 1 + 1 + 1 (4 sets) but 4 + 4 + 4 is 3. Treat each square k*k as a coin.",
            "1-D DP like the fewest-coins problem, with coins = perfect squares <= n.",
            "squares = [k*k for k in range(1, isqrt(n) + 1)]\nfewest = [0] + [inf] * n\nfor x in range(1, n + 1):\n    for s in squares:\n        if s > x: break\n        fewest[x] = min(fewest[x], fewest[x - s] + 1)\nreturn fewest[n]",
        ],
        "solution": """
from math import isqrt
def fewest_squares(n):
    squares = [k * k for k in range(1, isqrt(n) + 1)]
    fewest = [0] + [n + 1] * n
    for x in range(1, n + 1):
        best = n + 1
        for s in squares:
            if s > x:
                break
            if fewest[x - s] + 1 < best:
                best = fewest[x - s] + 1
        fewest[x] = best
    return fewest[n]
""",
        "brute": """
def fewest_squares(n):
    def go(x):
        if x == 0:
            return 0
        best = x
        k = 1
        while k * k <= x:
            best = min(best, 1 + go(x - k * k))
            k += 1
        return best
    return go(n)
""",
        "rand": "lambda g: [g.randint(1, 30)]",
        "tests": [
            {"args": [12]},
            {"args": [13]},
            {"args": [7]},
            {"args": [1], "cat": "edge"},
            {"args": [16], "cat": "edge"},
            {"args": [43]},
            {"gen": "[4999]", "cat": "large", "size": "n = 4,999"},
        ],
    },
    # ---------------------------------------------------------------- held-out assessment
    {
        "id": "as-dp-split",
        "family": "as-dp-split",
        "pattern": "dp_1d",
        "pool": "assessment",
        "title": "Word Split",
        "difficulty": 4,
        "statement": """
A hashtag lost its spaces. Given the string `tag` and a list of dictionary `words`, return `True` if `tag` can be split into a sequence of one or more
dictionary words (words may be reused), and `False` otherwise. An empty `tag` counts as splittable.

- `0 <= len(tag) <= 3000`, `0 <= len(words) <= 1000`, `1 <= len(words[i]) <= 20`
""",
        "fn": "can_split",
        "params": ["tag", "words"],
        "clue": "can a string be cut into valid pieces",
        "crux": "ok[i] means the first i characters can be split. ok[i] is true if some dictionary word ends at i and ok[i - len(word)] is true. Checking only word lengths up to 20 keeps it fast.",
        "crux_keywords": ["ok[i]", "prefix", "ends at i", "ok[i - len]", "dictionary", "set", "build"],
        "hints": [
            "If the whole tag can be split, what can you say about the tag without its last word?",
            "Let ok[i] mean tag[:i] can be split. Then ok[i] is true if for some word w, tag ends with w at position i and ok[i - len(w)] is true.",
            "1-D DP over prefixes with a set of words.",
            "words = set(words); L = max length\nok = [True] + [False] * n\nfor i in range(1, n + 1):\n    for j in range(max(0, i - L), i):\n        if ok[j] and tag[j:i] in words: ok[i] = True; break\nreturn ok[n]",
        ],
        "solution": """
def can_split(tag, words):
    vocab = set(words)
    longest = max((len(w) for w in vocab), default=0)
    n = len(tag)
    ok = [True] + [False] * n
    for i in range(1, n + 1):
        for j in range(max(0, i - longest), i):
            if ok[j] and tag[j:i] in vocab:
                ok[i] = True
                break
    return ok[n]
""",
        "brute": """
def can_split(tag, words):
    def go(i):
        if i == len(tag):
            return True
        return any(tag.startswith(w, i) and go(i + len(w)) for w in words)
    return go(0)
""",
        "rand": "lambda g: [g.letters(g.randint(0, 8), 'ab'), [g.letters(g.randint(1, 3), 'ab') for _ in range(g.randint(0, 4))]]",
        "tests": [
            {"args": ["lovepython", ["love", "py", "thon", "python"]]},
            {"args": ["catsandog", ["cats", "dog", "sand", "and", "cat"]]},
            {"args": ["", ["a"]], "cat": "edge"},
            {"args": ["aaaa", []], "cat": "edge"},
            {"args": ["abab", ["ab"]], "cat": "duplicates"},
            {"gen": "['a' * 2000 + 'b', ['a', 'aa', 'aaa', 'aaaa']]", "cat": "large", "size": "n = 2,001"},
        ],
    },
]
