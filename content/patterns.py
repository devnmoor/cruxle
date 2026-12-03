"""The 8 MVP patterns and the two held-out assessment forms.

Each pattern lists the "tells": the kinds of details in a problem statement
that should make you reach for it. Spot the pattern drills train exactly this.
"""

PATTERNS = [
    {
        "id": "two_pointers",
        "name": "Two pointers",
        "short": "Two indices walk the array (from both ends, or one chasing the other) and each step rules out many options.",
        "tells": ["sorted input", "pairs or triples with a target sum", "compare the ends", "in-place with O(1) extra space"],
        "color": "#E0703A",
    },
    {
        "id": "sliding_window",
        "name": "Sliding window",
        "short": "Grow and shrink a contiguous range, updating a running summary instead of recomputing it.",
        "tells": ["contiguous subarray or substring", "longest or shortest stretch that satisfies a rule", "every block of k in a row"],
        "color": "#2F8F83",
    },
    {
        "id": "hash_map",
        "name": "Hash map",
        "short": "Remember what you've seen (values, counts, first positions, canonical keys) for O(1) lookups.",
        "tells": ["have I seen the complement?", "count or group equal things", "prefix sums equal to a value", "unsorted input with a pair target"],
        "color": "#6A5ACD",
    },
    {
        "id": "binary_search",
        "name": "Binary search",
        "short": "Halve the search space each step: over a sorted array, or over the answer itself when feasibility is monotonic.",
        "tells": ["sorted (maybe rotated)", "many queries on a fixed sorted list", "minimum capacity / speed / largest minimum that works", "n up to 10^9 or 10^18"],
        "color": "#C2477A",
    },
    {
        "id": "bfs_dfs",
        "name": "BFS / DFS",
        "short": "Explore a graph or grid. BFS for fewest steps in an unweighted graph, DFS/BFS for connected pieces.",
        "tells": ["grid or network", "fewest moves / steps", "count regions or groups", "spreads to neighbors each minute"],
        "color": "#3A7BD5",
    },
    {
        "id": "heap",
        "name": "Heap",
        "short": "Keep the smallest or largest items ready while data keeps arriving or changing.",
        "tells": ["k-th largest or smallest as you go", "repeatedly take the two biggest / smallest", "greedy with the best option so far"],
        "color": "#B8860B",
    },
    {
        "id": "intervals",
        "name": "Intervals",
        "short": "Sort by start or end, then sweep: merge overlaps, count how many overlap, or pick greedily.",
        "tells": ["start and end times", "overlapping bookings", "most non-overlapping", "how many at once"],
        "color": "#4E8A3E",
    },
    {
        "id": "dp_1d",
        "name": "1-D dynamic programming",
        "short": "The answer for position i is built from answers for a few earlier positions.",
        "tells": ["number of ways", "fewest / most with choices at each step", "can't take two adjacent", "can it be split into pieces"],
        "color": "#8C5A3C",
    },
]

# Held-out forms for the Day 1 baseline and the week-6 final test.
# Learners are randomly assigned A-then-B or B-then-A (counterbalancing), so a
# form that is slightly easier can't fake improvement.
FORMS = {
    "A": {
        "minutes": 30,
        "problems": ["as-tp-gap", "as-bfs-lock", "as-bs-sensors"],
        "spot": ["as-sp-tp-1", "as-sp-sw-1", "as-sp-hm-1", "as-sp-bs-1", "as-sp-bfs-1", "as-sp-heap-1",
                 "as-sp-iv-1", "as-sp-dp-1", "as-sp-tp-2", "as-sp-hm-2", "as-sp-bfs-2", "as-sp-iv-2"],
    },
    "B": {
        "minutes": 30,
        "problems": ["as-sw-repair", "as-iv-free", "as-dp-split"],
        "spot": ["as-sp-tp-3", "as-sp-sw-2", "as-sp-hm-3", "as-sp-bs-2", "as-sp-bfs-3", "as-sp-heap-2",
                 "as-sp-iv-3", "as-sp-dp-2", "as-sp-sw-3", "as-sp-bs-3", "as-sp-heap-3", "as-sp-dp-3"],
    },
}
