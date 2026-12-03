PROBLEMS = [
    # ---------------------------------------------------------------- family: complement lookup on unsorted input
    {
        "id": "hm-pairs-a",
        "family": "hm-pairs",
        "pattern": "hash_map",
        "pool": "practice",
        "title": "Gift Card",
        "difficulty": 1,
        "statement": """
`prices` lists item prices in the order they appear in a catalog (**not sorted**). You want two different items that use up a gift card worth exactly `card`.

Return `[i, j]` with `i < j` and `prices[i] + prices[j] == card`. If several pairs work, choose the one with the smallest `j`, and among those the smallest `i`.
Return `[]` if no pair works.

- `0 <= len(prices) <= 100000`
- `-10^9 <= prices[i], card <= 10^9`
""",
        "fn": "gift_pair",
        "params": ["prices", "card"],
        "clue": "unsorted + pair with a target sum",
        "crux": "Scan once. For each price, the partner it needs is card - price; a hash map of earlier prices (first index seen) answers 'have I seen it?' in O(1).",
        "crux_keywords": ["complement", "card - price", "seen", "map", "earlier", "first", "one pass"],
        "hints": [
            "When you're looking at prices[j], what exact value would its partner need to have?",
            "The partner needs card - prices[j]. If you remember every earlier price (and the first index where it appeared), you can check in O(1).",
            "One pass with a hash map from value to first index.",
            "first = {}\nfor j, p in enumerate(prices):\n    if card - p in first: return [first[card - p], j]\n    if p not in first: first[p] = j\nreturn []",
        ],
        "solution": """
def gift_pair(prices, card):
    first = {}
    for j, p in enumerate(prices):
        need = card - p
        if need in first:
            return [first[need], j]
        if p not in first:
            first[p] = j
    return []
""",
        "brute": """
def gift_pair(prices, card):
    for j in range(len(prices)):
        for i in range(j):
            if prices[i] + prices[j] == card:
                return [i, j]
    return []
""",
        "rand": "lambda g: [g.ints(g.randint(0, 9), -5, 5), g.randint(-8, 8)]",
        "tests": [
            {"args": [[7, 2, 11, 15], 9]},
            {"args": [[3, 2, 4], 6]},
            {"args": [[1, 5, 3, 3], 6], "cat": "duplicates"},
            {"args": [[3], 6], "cat": "edge"},
            {"args": [[], 0], "cat": "edge"},
            {"args": [[-3, 4, 3, 90], 0], "cat": "negatives"},
            {"args": [[5, 5, 1, 9], 10], "cat": "duplicates"},
            {"gen": "[ints(100000, 1, 10**9, 151), 7]", "cat": "large", "size": "n = 100,000"},
        ],
        "pitfalls": [
            {
                "mistake": "boundary",
                "q": "prices = [3], card = 6. Your code stores 3 first, then checks for 6 - 3. What happens?",
                "options": ["It wrongly pairs the item with itself", "It returns [] correctly", "KeyError", "It returns [0, 1]"],
                "answer": 0,
                "why": "Check for the complement before inserting the current price, so an item can't be its own partner.",
            },
            {
                "mistake": "wrong_pattern",
                "q": "Why not sort and use two pointers here?",
                "options": ["Sorting loses the original indices you must return (and costs O(n log n))", "Two pointers never works on pairs", "Hash maps are always faster", "The list may be empty"],
                "answer": 0,
                "why": "Two pointers needs sorted order, but this problem asks for positions in the original order. You could sort index pairs, but the hash map is simpler and O(n).",
            },
        ],
    },
    {
        "id": "hm-pairs-b",
        "family": "hm-pairs",
        "pattern": "hash_map",
        "pool": "practice",
        "title": "Matching Shifts",
        "difficulty": 2,
        "statement": """
`hours` lists the shift lengths of workers (any order). Two workers `i < j` make a "full day" if `hours[i] + hours[j] == day`.
Return how many such pairs exist.

- `0 <= len(hours) <= 100000`
- `-1000 <= hours[i] <= 1000`, `-2000 <= day <= 2000`
""",
        "fn": "count_full_days",
        "params": ["hours", "day"],
        "clue": "count pairs with a target sum (unsorted)",
        "crux": "Walk left to right keeping counts of values seen so far; each new value h pairs with every earlier worker whose shift was day - h, so add that count.",
        "crux_keywords": ["count", "seen", "so far", "day - h", "complement", "map", "add"],
        "hints": [
            "For the worker at position j, how many earlier workers could they pair with?",
            "Exactly the number of earlier workers with hours equal to day - hours[j]. A counts map gives that instantly.",
            "One pass with a hash map of value counts.",
            "seen = {}; pairs = 0\nfor h in hours:\n    pairs += seen.get(day - h, 0)\n    seen[h] = seen.get(h, 0) + 1\nreturn pairs",
        ],
        "solution": """
def count_full_days(hours, day):
    seen = {}
    pairs = 0
    for h in hours:
        pairs += seen.get(day - h, 0)
        seen[h] = seen.get(h, 0) + 1
    return pairs
""",
        "brute": """
def count_full_days(hours, day):
    n = len(hours)
    return sum(1 for i in range(n) for j in range(i + 1, n) if hours[i] + hours[j] == day)
""",
        "rand": "lambda g: [g.ints(g.randint(0, 9), -4, 4), g.randint(-6, 6)]",
        "tests": [
            {"args": [[4, 4, 4], 8]},
            {"args": [[1, 7, 3, 5], 8]},
            {"args": [[2, 6, 6, 2, 4], 8], "cat": "duplicates"},
            {"args": [[], 8], "cat": "edge"},
            {"args": [[8], 16], "cat": "edge"},
            {"args": [[-2, 10, 0, 8], 8], "cat": "negatives"},
            {"gen": "[ints(100000, -1000, 1000, 161), 17]", "cat": "large", "size": "n = 100,000"},
        ],
    },
    # ---------------------------------------------------------------- family: prefix sums in a map
    {
        "id": "hm-prefix-a",
        "family": "hm-prefix",
        "pattern": "hash_map",
        "pool": "practice",
        "title": "Ledger Check",
        "difficulty": 3,
        "statement": """
A ledger has daily changes `entries` (can be negative). Count how many runs of **consecutive** days add up to exactly `k`.

- `0 <= len(entries) <= 100000`
- `-1000 <= entries[i] <= 1000`, `-10^7 <= k <= 10^7`
""",
        "fn": "count_exact",
        "params": ["entries", "k"],
        "clue": "count contiguous runs with an exact sum (negatives allowed)",
        "crux": "A run i+1..j sums to k exactly when prefix[j] - prefix[i] == k. Walk once, and for each prefix sum add how many earlier prefixes equal prefix - k (counts in a hash map, starting with {0: 1}).",
        "crux_keywords": ["prefix", "sum", "earlier", "prefix - k", "count", "map", "0: 1"],
        "hints": [
            "Write the sum of days i+1..j using running totals. What's the condition for it to equal k?",
            "sum(i+1..j) = prefix[j] - prefix[i]. So for each j you need the number of earlier prefixes equal to prefix[j] - k.",
            "Prefix sums + a hash map of how often each prefix appeared. Negatives rule out the sliding window here.",
            "seen = {0: 1}; total = count = 0\nfor x in entries:\n    total += x\n    count += seen.get(total - k, 0)\n    seen[total] = seen.get(total, 0) + 1\nreturn count",
        ],
        "solution": """
def count_exact(entries, k):
    seen = {0: 1}
    total = count = 0
    for x in entries:
        total += x
        count += seen.get(total - k, 0)
        seen[total] = seen.get(total, 0) + 1
    return count
""",
        "brute": """
def count_exact(entries, k):
    count = 0
    for i in range(len(entries)):
        s = 0
        for j in range(i, len(entries)):
            s += entries[j]
            if s == k:
                count += 1
    return count
""",
        "rand": "lambda g: [g.ints(g.randint(0, 9), -3, 3), g.randint(-3, 3)]",
        "tests": [
            {"args": [[1, 1, 1], 2]},
            {"args": [[1, 2, 3], 3]},
            {"args": [[3, -3, 3, -3], 0], "cat": "negatives"},
            {"args": [[], 0], "cat": "edge"},
            {"args": [[5], 5], "cat": "edge"},
            {"args": [[0, 0, 0], 0], "cat": "edge"},
            {"args": [[2, -1, 2, -1, 2], 2], "cat": "negatives"},
            {"gen": "[ints(100000, -20, 20, 171), 5]", "cat": "large", "size": "n = 100,000"},
        ],
        "pitfalls": [
            {
                "mistake": "boundary",
                "q": "You start with `seen = {}` instead of `{0: 1}`. Which ledger now gives the wrong count?",
                "options": ["entries = [5], k = 5", "entries = [1, 2], k = 10", "entries = [], k = 0", "entries = [2, 2], k = 3"],
                "answer": 0,
                "why": "The run that starts at day 0 needs an 'empty prefix' with sum 0. Without {0: 1}, every run starting at the first day is missed.",
            },
            {
                "mistake": "wrong_pattern",
                "q": "Why doesn't a sliding window work for this problem?",
                "options": ["Entries can be negative, so growing the window can lower the sum", "Windows only work on strings", "k can be zero", "The ledger is too long"],
                "answer": 0,
                "why": "Sliding windows need the sum to move predictably as the window grows or shrinks. Negative values break that, so you use prefix sums instead.",
            },
        ],
    },
    {
        "id": "hm-prefix-b",
        "family": "hm-prefix",
        "pattern": "hash_map",
        "pool": "practice",
        "title": "Even Match",
        "difficulty": 3,
        "statement": """
A team's season is a string `results` of `'W'` (win) and `'L'` (loss). Return the length of the longest run of **consecutive** games with exactly as many wins as losses.

- `0 <= len(results) <= 100000`
""",
        "fn": "longest_even",
        "params": ["results"],
        "clue": "longest contiguous stretch with equal counts",
        "crux": "Score a win +1 and a loss -1. A run is even exactly when the running balance at its end equals the balance just before its start, so remember the first index each balance appears and measure the distance.",
        "crux_keywords": ["+1", "-1", "balance", "first", "seen", "same", "distance", "prefix"],
        "hints": [
            "Turn W into +1 and L into -1. What's the sum of an even run?",
            "A run has sum 0 when the running balance at its end equals the balance right before it starts. To make the run longest, use the earliest index for that balance.",
            "Prefix balance + hash map of first occurrence (with balance 0 at index -1).",
            "first = {0: -1}; bal = best = 0\nfor i, r in enumerate(results):\n    bal += 1 if r == 'W' else -1\n    if bal in first: best = max(best, i - first[bal])\n    else: first[bal] = i\nreturn best",
        ],
        "solution": """
def longest_even(results):
    first = {0: -1}
    bal = best = 0
    for i, r in enumerate(results):
        bal += 1 if r == "W" else -1
        if bal in first:
            best = max(best, i - first[bal])
        else:
            first[bal] = i
    return best
""",
        "brute": """
def longest_even(results):
    best = 0
    for i in range(len(results)):
        bal = 0
        for j in range(i, len(results)):
            bal += 1 if results[j] == "W" else -1
            if bal == 0:
                best = max(best, j - i + 1)
    return best
""",
        "rand": "lambda g: [g.letters(g.randint(0, 12), 'WL')]",
        "tests": [
            {"args": ["WLWW"]},
            {"args": ["WWLLW"]},
            {"args": ["WWWW"]},
            {"args": [""], "cat": "edge"},
            {"args": ["W"], "cat": "edge"},
            {"args": ["LWLWLW"]},
            {"gen": "[letters(100000, 'WL', 181)]", "cat": "large", "size": "n = 100,000"},
        ],
        "pitfalls": [
            {
                "mistake": "wrong_details",
                "q": "You update `first[bal] = i` every time (not just the first time). What happens?",
                "options": ["Runs get measured from a later start, so the answer is too short", "Nothing changes", "It crashes on empty input", "The answer becomes too long"],
                "answer": 0,
                "why": "To make a run as long as possible you want the earliest index with the same balance. Overwriting keeps the latest one.",
            },
        ],
    },
    # ---------------------------------------------------------------- family: canonical key -> bucket
    {
        "id": "hm-bucket-a",
        "family": "hm-bucket",
        "pattern": "hash_map",
        "pool": "practice",
        "title": "Anagram Crates",
        "difficulty": 2,
        "statement": """
Words are packed into crates: two words share a crate if one is an anagram of the other (same letters, same counts, any order).
Given `words` (lowercase), return the number of words in the fullest crate. Equal words at different positions both count. Return `0` for no words.

- `0 <= len(words) <= 100000`
- `1 <= len(words[i]) <= 10`
""",
        "fn": "fullest_crate",
        "params": ["words"],
        "clue": "group things that are 'the same' under some rearrangement",
        "crux": "Give every word a canonical key that's identical for all its anagrams (its sorted letters, or a letter-count tuple) and count words per key in a hash map.",
        "crux_keywords": ["canonical", "key", "sorted", "letters", "count", "group", "map"],
        "hints": [
            "What could you compute from a word that comes out the same for every one of its anagrams?",
            "Sorting a word's letters ('tea' -> 'aet', 'eat' -> 'aet') gives the same key for all anagrams.",
            "Hash map from canonical key to count.",
            "counts = {}\nfor w in words:\n    key = ''.join(sorted(w))\n    counts[key] = counts.get(key, 0) + 1\nreturn max(counts.values(), default=0)",
        ],
        "solution": """
def fullest_crate(words):
    counts = {}
    for w in words:
        key = "".join(sorted(w))
        counts[key] = counts.get(key, 0) + 1
    return max(counts.values(), default=0)
""",
        "brute": """
def fullest_crate(words):
    best = 0
    for w in words:
        best = max(best, sum(1 for v in words if sorted(v) == sorted(w)))
    return best
""",
        "rand": "lambda g: [[g.letters(g.randint(1, 3), 'abc') for _ in range(g.randint(0, 6))]]",
        "tests": [
            {"args": [["eat", "tea", "tan", "ate", "nat", "bat"]]},
            {"args": [["abc", "def"]]},
            {"args": [["a", "a", "a"]], "cat": "duplicates"},
            {"args": [[]], "cat": "edge"},
            {"args": [["ab", "ba", "abb", "bab"]], "cat": "constraint"},
            {"gen": "[(lambda g: [g.letters(5, 'abcdef') for _ in range(30000)])(Rng(191))]", "cat": "large", "size": "30,000 words"},
        ],
        "pitfalls": [
            {
                "mistake": "misread",
                "q": "Are 'ab' and 'abb' in the same crate?",
                "options": ["No: anagrams need the same letter counts, not just the same letters", "Yes: they use the same letters", "Only if sorted", "Yes, because both start with 'a'"],
                "answer": 0,
                "why": "set('ab') == set('abb'), but they aren't anagrams. Using set() as the key is a common misread.",
            },
        ],
    },
    {
        "id": "hm-bucket-b",
        "family": "hm-bucket",
        "pattern": "hash_map",
        "pool": "practice",
        "title": "Shift Clubs",
        "difficulty": 3,
        "statement": """
Two lowercase words are in the same club if you can turn one into the other by shifting **every** letter forward by the same amount,
wrapping from `z` to `a` (for example `abc`, `bcd` and `zab` are all in one club). Words of different lengths are never in the same club.

Given `words`, return the size of the largest club (equal words at different positions both count). Return `0` for no words.

- `0 <= len(words) <= 100000`
- `1 <= len(words[i]) <= 10`
""",
        "fn": "largest_club",
        "params": ["words"],
        "clue": "group words equivalent under a transformation",
        "crux": "Describe each word by the gaps between its letters and its first letter (mod 26). That tuple is the same for every word in a club, so count words per tuple in a hash map.",
        "crux_keywords": ["key", "differences", "first letter", "mod 26", "shift", "canonical", "map"],
        "hints": [
            "Shift every word in a club so it starts with 'a'. What do you notice?",
            "Shifting 'bcd' back by 1 gives 'abc', same as 'zab' shifted forward by 1. The key can be the tuple of (letter - first letter) mod 26.",
            "Hash map from a shift-invariant key to count.",
            "counts = {}\nfor w in words:\n    key = tuple((ord(c) - ord(w[0])) % 26 for c in w)\n    counts[key] = counts.get(key, 0) + 1\nreturn max(counts.values(), default=0)",
        ],
        "solution": """
def largest_club(words):
    counts = {}
    for w in words:
        key = tuple((ord(c) - ord(w[0])) % 26 for c in w)
        counts[key] = counts.get(key, 0) + 1
    return max(counts.values(), default=0)
""",
        "brute": """
def largest_club(words):
    def same(a, b):
        if len(a) != len(b):
            return False
        return any(all(chr((ord(x) - 97 + s) % 26 + 97) == y for x, y in zip(a, b)) for s in range(26))
    return max((sum(1 for v in words if same(w, v)) for w in words), default=0)
""",
        "rand": "lambda g: [[g.letters(g.randint(1, 3), 'abyz') for _ in range(g.randint(0, 6))]]",
        "tests": [
            {"args": [["abc", "bcd", "zab", "xyz", "az", "ba"]]},
            {"args": [["a", "b", "z"]]},
            {"args": [["ab", "abc"]], "cat": "constraint"},
            {"args": [[]], "cat": "edge"},
            {"args": [["az", "ba", "ab"]], "cat": "edge"},
            {"gen": "[(lambda g: [g.letters(4, 'abcdwxyz') for _ in range(20000)])(Rng(193))]", "cat": "large", "size": "20,000 words", "brute": False},
        ],
        "pitfalls": [
            {
                "mistake": "boundary",
                "q": "Your key uses `ord(c) - ord(w[0])` without `% 26`. Which pair is wrongly split into two clubs?",
                "options": ["'az' and 'ba'", "'ab' and 'bc'", "'a' and 'b'", "'abc' and 'abd'"],
                "answer": 0,
                "why": "'az' gives (0, 25) and 'ba' gives (0, -1). They're the same club because shifting wraps from z to a; mod 26 makes both (0, 25).",
            },
        ],
    },
]
