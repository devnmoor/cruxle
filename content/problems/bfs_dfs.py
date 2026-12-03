PROBLEMS = [
    # ---------------------------------------------------------------- family: shortest path in an unweighted grid/graph
    {
        "id": "bfs-path-a",
        "family": "bfs-path",
        "pattern": "bfs_dfs",
        "pool": "practice",
        "title": "Courier Grid",
        "difficulty": 2,
        "statement": """
A city map is a list of equal-length strings: `'.'` is open street and `'#'` is a building. A courier starts at the top-left cell and must reach the
bottom-right cell, moving up, down, left or right one cell per step through open streets.

Return the fewest steps needed, or `-1` if it's impossible (including when the start or the goal is a building). A 1x1 open map needs 0 steps.

- `1 <= rows, cols <= 300`
""",
        "fn": "fewest_steps",
        "params": ["grid"],
        "clue": "fewest moves on a grid where every move costs the same",
        "crux": "Every move costs 1, so explore in rings: BFS from the start visits cells in order of distance, and the first time it reaches the goal is the shortest path. Mark cells when you enqueue them so none is processed twice.",
        "crux_keywords": ["bfs", "queue", "unweighted", "distance", "layer", "visited", "first time", "shortest"],
        "hints": [
            "If every step costs the same, what order should you explore cells in so the first time you reach the goal is the fastest way?",
            "Visit all cells 1 step away, then all cells 2 steps away, and so on. A queue does exactly that.",
            "Breadth-first search from the start, with a visited set (or a distance grid).",
            "if start or goal is '#': return -1\nq = deque([(0, 0, 0)]); seen = {(0, 0)}\nwhile q:\n    r, c, d = q.popleft()\n    if (r, c) == goal: return d\n    for each open, unseen neighbor: mark seen, append (nr, nc, d + 1)\nreturn -1",
        ],
        "solution": """
from collections import deque
def fewest_steps(grid):
    R, C = len(grid), len(grid[0])
    if grid[0][0] == "#" or grid[R - 1][C - 1] == "#":
        return -1
    dist = [[-1] * C for _ in range(R)]
    dist[0][0] = 0
    q = deque([(0, 0)])
    while q:
        r, c = q.popleft()
        if r == R - 1 and c == C - 1:
            return dist[r][c]
        for nr, nc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
            if 0 <= nr < R and 0 <= nc < C and grid[nr][nc] == "." and dist[nr][nc] == -1:
                dist[nr][nc] = dist[r][c] + 1
                q.append((nr, nc))
    return -1
""",
        "brute": """
def fewest_steps(grid):
    R, C = len(grid), len(grid[0])
    if grid[0][0] == "#" or grid[R - 1][C - 1] == "#":
        return -1
    INF = float("inf")
    d = [[INF] * C for _ in range(R)]
    d[0][0] = 0
    changed = True
    while changed:
        changed = False
        for r in range(R):
            for c in range(C):
                if grid[r][c] != ".":
                    continue
                for nr, nc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
                    if 0 <= nr < R and 0 <= nc < C and d[nr][nc] + 1 < d[r][c]:
                        d[r][c] = d[nr][nc] + 1
                        changed = True
    return -1 if d[R - 1][C - 1] == INF else d[R - 1][C - 1]
""",
        "rand": "lambda g: [g.grid(g.randint(1, 5), g.randint(1, 5), 0.7)]",
        "tests": [
            {"args": [["..#", "#..", "#.."]]},
            {"args": [[".#", "#."]]},
            {"args": [["....", "##.#", "....", ".##."]]},
            {"args": [["."]], "cat": "edge"},
            {"args": [["#."]], "cat": "edge"},
            {"args": [["..", ".#"]], "cat": "edge"},
            {"args": [[".....", "####.", ".....", ".####", "....."]]},
            {"gen": "[grid(300, 300, 0.7, 251, corners=True)]", "cat": "large", "size": "300 x 300"},
        ],
        "pitfalls": [
            {
                "mistake": "wrong_pattern",
                "q": "Why does DFS (going as deep as possible first) not directly give the fewest steps here?",
                "options": ["DFS may reach the goal first along a long winding path", "DFS can't handle walls", "DFS is always slower than BFS", "DFS needs a sorted grid"],
                "answer": 0,
                "why": "DFS finds *a* path, not the shortest. BFS explores by distance, so its first arrival is the shortest when all moves cost the same.",
            },
            {
                "mistake": "too_slow",
                "q": "You mark a cell visited when you *pop* it from the queue instead of when you push it. What happens on a big open grid?",
                "options": ["The same cell gets pushed many times, so the queue blows up", "You get a wrong answer every time", "Nothing changes", "It turns into DFS"],
                "answer": 0,
                "why": "Several neighbors can push the same cell before it's popped. Marking on push keeps every cell in the queue at most once.",
            },
        ],
    },
    {
        "id": "bfs-path-b",
        "family": "bfs-path",
        "pattern": "bfs_dfs",
        "pool": "practice",
        "title": "Knight Courier",
        "difficulty": 3,
        "statement": """
A knight delivers mail on an `n x n` board. Some squares are `blocked` (a list of `[row, col]`). From `start` it must reach `goal` using knight moves
(two squares one way and one square perpendicular), never landing on a blocked square or leaving the board.

Return the fewest moves, or `-1` if impossible (including when the start or the goal is blocked).

- `1 <= n <= 300`
""",
        "fn": "knight_moves",
        "params": ["n", "blocked", "start", "goal"],
        "clue": "fewest moves, every move costs the same",
        "crux": "It's still 'fewest equal-cost moves', so it's BFS. The board squares are the nodes and the 8 knight jumps are the edges; the grid shape doesn't have to be 4-neighbor for BFS to apply.",
        "crux_keywords": ["bfs", "queue", "knight", "moves", "nodes", "edges", "unweighted", "visited"],
        "hints": [
            "Forget the chess story. What are the 'places' and what are the 'steps' here, and does every step cost the same?",
            "Squares are nodes, each of the 8 knight jumps is an edge of cost 1. Fewest moves in an unweighted graph means BFS.",
            "BFS with a visited grid; generate the 8 knight neighbors of each square.",
            "if start or goal blocked: return -1\nq = deque([(start, 0)]); seen = {start}\nwhile q:\n    (r, c), d = q.popleft()\n    if (r, c) == goal: return d\n    for dr, dc in the 8 jumps: if on board, not blocked, not seen: push\nreturn -1",
        ],
        "solution": """
from collections import deque
def knight_moves(n, blocked, start, goal):
    bad = {(r, c) for r, c in blocked}
    s, t = tuple(start), tuple(goal)
    if s in bad or t in bad:
        return -1
    jumps = ((1, 2), (2, 1), (-1, 2), (-2, 1), (1, -2), (2, -1), (-1, -2), (-2, -1))
    seen = {s}
    q = deque([(s, 0)])
    while q:
        (r, c), d = q.popleft()
        if (r, c) == t:
            return d
        for dr, dc in jumps:
            nr, nc = r + dr, c + dc
            if 0 <= nr < n and 0 <= nc < n and (nr, nc) not in bad and (nr, nc) not in seen:
                seen.add((nr, nc))
                q.append(((nr, nc), d + 1))
    return -1
""",
        "brute": """
def knight_moves(n, blocked, start, goal):
    bad = {(r, c) for r, c in blocked}
    s, t = tuple(start), tuple(goal)
    if s in bad or t in bad:
        return -1
    INF = float("inf")
    d = {(r, c): INF for r in range(n) for c in range(n) if (r, c) not in bad}
    d[s] = 0
    jumps = ((1, 2), (2, 1), (-1, 2), (-2, 1), (1, -2), (2, -1), (-1, -2), (-2, -1))
    changed = True
    while changed:
        changed = False
        for (r, c) in d:
            for dr, dc in jumps:
                p = (r + dr, c + dc)
                if p in d and d[p] + 1 < d[(r, c)]:
                    d[(r, c)] = d[p] + 1
                    changed = True
    return -1 if d[t] == INF else d[t]
""",
        "rand": "lambda g: (lambda n: [n, [[g.randint(0, n - 1), g.randint(0, n - 1)] for _ in range(g.randint(0, 4))], [0, 0], [n - 1, n - 1]])(g.randint(1, 6))",
        "tests": [
            {"args": [8, [], [0, 0], [7, 7]]},
            {"args": [5, [[1, 2], [2, 1]], [0, 0], [4, 4]]},
            {"args": [3, [], [0, 0], [1, 1]]},
            {"args": [1, [], [0, 0], [0, 0]], "cat": "edge"},
            {"args": [4, [[3, 3]], [0, 0], [3, 3]], "cat": "edge"},
            {"args": [2, [], [0, 0], [1, 1]], "cat": "edge"},
            {"gen": "[300, [[r, c] for r, c in zip(ints(5000, 0, 299, 261), ints(5000, 0, 299, 262)) if (r, c) not in ((0, 0), (299, 299))], [0, 0], [299, 299]]", "cat": "large", "size": "300 x 300 board"},
        ],
    },
    # ---------------------------------------------------------------- family: connected components
    {
        "id": "bfs-comp-a",
        "family": "bfs-comp",
        "pattern": "bfs_dfs",
        "pool": "practice",
        "title": "Island Count",
        "difficulty": 2,
        "statement": """
A satellite image is a grid of `1` (land) and `0` (water) given as a list of lists. Land cells touching up, down, left or right belong to the same island.
Return how many islands there are.

- `0 <= rows, cols <= 300` (an empty grid has 0 islands)
""",
        "fn": "count_islands",
        "params": ["grid"],
        "clue": "count connected regions in a grid",
        "crux": "Scan every cell. Each time you find land you haven't visited, that's a new island: count it and flood-fill (BFS or DFS) all land connected to it so it's never counted again.",
        "crux_keywords": ["flood", "fill", "visited", "new island", "count", "dfs", "bfs", "connected"],
        "hints": [
            "When you hit a land cell, how do you make sure the rest of its island isn't counted again later?",
            "Each unvisited land cell starts a new island. From it, visit every connected land cell and mark them.",
            "Connected components with a flood fill (iterative DFS with a stack, or BFS with a queue).",
            "count = 0\nfor each cell (r, c):\n    if grid[r][c] == 1 and not seen:\n        count += 1\n        stack = [(r, c)]; mark seen\n        while stack: pop, push unseen land neighbors (mark when pushing)\nreturn count",
        ],
        "solution": """
def count_islands(grid):
    if not grid or not grid[0]:
        return 0
    R, C = len(grid), len(grid[0])
    seen = [[False] * C for _ in range(R)]
    count = 0
    for r in range(R):
        for c in range(C):
            if grid[r][c] == 1 and not seen[r][c]:
                count += 1
                seen[r][c] = True
                stack = [(r, c)]
                while stack:
                    x, y = stack.pop()
                    for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                        if 0 <= nx < R and 0 <= ny < C and grid[nx][ny] == 1 and not seen[nx][ny]:
                            seen[nx][ny] = True
                            stack.append((nx, ny))
    return count
""",
        "brute": """
def count_islands(grid):
    if not grid or not grid[0]:
        return 0
    R, C = len(grid), len(grid[0])
    parent = {}
    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a
    for r in range(R):
        for c in range(C):
            if grid[r][c] == 1:
                parent[(r, c)] = (r, c)
    for r in range(R):
        for c in range(C):
            if grid[r][c] == 1:
                for nr, nc in ((r + 1, c), (r, c + 1)):
                    if (nr, nc) in parent:
                        parent[find((r, c))] = find((nr, nc))
    return len({find(p) for p in parent})
""",
        "rand": "lambda g: [g.binary_grid(g.randint(1, 5), g.randint(1, 5), 0.5)]",
        "tests": [
            {"args": [[[1, 1, 0, 0], [1, 0, 0, 1], [0, 0, 1, 1], [0, 0, 0, 0]]]},
            {"args": [[[1, 0, 1], [0, 1, 0], [1, 0, 1]]]},
            {"args": [[[1, 1, 1], [0, 1, 0], [1, 1, 1]]]},
            {"args": [[]], "cat": "edge"},
            {"args": [[[0]]], "cat": "edge"},
            {"args": [[[1]]], "cat": "edge"},
            {"gen": "[binary_grid(300, 300, 0.45, 271)]", "cat": "large", "size": "300 x 300"},
        ],
        "pitfalls": [
            {
                "mistake": "misread",
                "q": "grid = [[1, 0], [0, 1]]. How many islands?",
                "options": ["2: diagonal cells don't connect", "1: they touch at a corner", "0", "4"],
                "answer": 0,
                "why": "The statement says up, down, left or right. Diagonal neighbors don't count, which changes the answer.",
            },
        ],
    },
    {
        "id": "bfs-comp-b",
        "family": "bfs-comp",
        "pattern": "bfs_dfs",
        "pool": "practice",
        "title": "Study Groups",
        "difficulty": 2,
        "statement": """
There are `n` students numbered `0` to `n - 1`. Each pair `[a, b]` in `friends` means `a` and `b` study together. Friends of friends end up in the same
study group. Return the number of study groups (a student with no friends is a group of one).

- `1 <= n <= 100000`, `0 <= len(friends) <= 100000`
""",
        "fn": "count_groups",
        "params": ["n", "friends"],
        "clue": "count groups formed by 'connected through' links",
        "crux": "Students are nodes and friendships are edges; a study group is a connected component. Build an adjacency list, then start a BFS/DFS from every unvisited student and count how many times you start.",
        "crux_keywords": ["graph", "nodes", "edges", "adjacency", "component", "bfs", "dfs", "unvisited", "union"],
        "hints": [
            "Draw students as dots and friendships as lines. What does a study group look like?",
            "A group is a connected component. Every time you find a student not yet visited, explore their whole component and count one group.",
            "Graph traversal over an adjacency list (or union-find).",
            "adj = [[] for _ in range(n)]; add both directions\nseen = [False] * n; groups = 0\nfor s in range(n):\n    if not seen[s]:\n        groups += 1; BFS/DFS from s marking seen\nreturn groups",
        ],
        "solution": """
def count_groups(n, friends):
    adj = [[] for _ in range(n)]
    for a, b in friends:
        adj[a].append(b)
        adj[b].append(a)
    seen = [False] * n
    groups = 0
    for s in range(n):
        if not seen[s]:
            groups += 1
            seen[s] = True
            stack = [s]
            while stack:
                u = stack.pop()
                for v in adj[u]:
                    if not seen[v]:
                        seen[v] = True
                        stack.append(v)
    return groups
""",
        "brute": """
def count_groups(n, friends):
    parent = list(range(n))
    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a
    for a, b in friends:
        parent[find(a)] = find(b)
    return len({find(i) for i in range(n)})
""",
        "rand": "lambda g: (lambda n: [n, [[g.randint(0, n - 1), g.randint(0, n - 1)] for _ in range(g.randint(0, 5))]])(g.randint(1, 7))",
        "tests": [
            {"args": [5, [[0, 1], [1, 2], [3, 4]]]},
            {"args": [4, []]},
            {"args": [3, [[0, 1], [1, 2], [2, 0]]]},
            {"args": [1, []], "cat": "edge"},
            {"args": [3, [[1, 1]]], "cat": "edge"},
            {"args": [4, [[0, 1], [0, 1], [2, 3]]], "cat": "duplicates"},
            {"gen": "[100000, [[a, b] for a, b in zip(ints(80000, 0, 99999, 281), ints(80000, 0, 99999, 282))]]", "cat": "large", "size": "100,000 students"},
        ],
    },
    # ---------------------------------------------------------------- family: multi-source BFS
    {
        "id": "bfs-multi-a",
        "family": "bfs-multi",
        "pattern": "bfs_dfs",
        "pool": "practice",
        "title": "Spreading Frost",
        "difficulty": 3,
        "statement": """
A pond is a list of equal-length strings: `'F'` is frozen, `'W'` is liquid water and `'.'` is a rock. Every minute, frost spreads from each frozen cell to the
water cells directly up, down, left and right of it. Rocks never freeze and frost can't cross them.

Return the number of minutes until no liquid water remains, `-1` if some water never freezes, or `0` if there's no water at all.

- `1 <= rows, cols <= 250`
""",
        "fn": "minutes_to_freeze",
        "params": ["pond"],
        "clue": "spreads from several starting points at once, one step per minute",
        "crux": "Put every frozen cell in the queue at time 0 and run one BFS. Layers of the BFS are minutes, so the time the last water cell is reached is the answer; any water never reached means -1.",
        "crux_keywords": ["multi-source", "all", "queue", "start", "bfs", "layer", "minute", "at once"],
        "hints": [
            "Would running a separate search from each frozen cell be necessary, or can all of them spread at the same time?",
            "Start the BFS with all frozen cells in the queue at distance 0. Each BFS layer is one minute.",
            "Multi-source BFS. Count the water cells first so you can tell whether all of them were reached.",
            "q = deque(all F cells with time 0); water = number of W\nwhile q:\n    r, c, t = q.popleft()\n    for each W neighbor: turn it to F, water -= 1, best = t + 1, push\nreturn best if water == 0 else -1",
        ],
        "solution": """
from collections import deque
def minutes_to_freeze(pond):
    R, C = len(pond), len(pond[0])
    g = [list(row) for row in pond]
    q = deque()
    water = 0
    for r in range(R):
        for c in range(C):
            if g[r][c] == "F":
                q.append((r, c, 0))
            elif g[r][c] == "W":
                water += 1
    best = 0
    while q:
        r, c, t = q.popleft()
        for nr, nc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
            if 0 <= nr < R and 0 <= nc < C and g[nr][nc] == "W":
                g[nr][nc] = "F"
                water -= 1
                best = t + 1
                q.append((nr, nc, t + 1))
    return best if water == 0 else -1
""",
        "brute": """
def minutes_to_freeze(pond):
    g = [list(row) for row in pond]
    R, C = len(g), len(g[0])
    minutes = 0
    while True:
        water = sum(row.count("W") for row in g)
        if water == 0:
            return minutes
        new = [row[:] for row in g]
        changed = False
        for r in range(R):
            for c in range(C):
                if g[r][c] == "W":
                    for nr, nc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
                        if 0 <= nr < R and 0 <= nc < C and g[nr][nc] == "F":
                            new[r][c] = "F"
                            changed = True
                            break
        if not changed:
            return -1
        g = new
        minutes += 1
""",
        "rand": "lambda g: (lambda r, c: [[''.join(g.choice('FWW.') for _ in range(c)) for _ in range(r)]])(g.randint(1, 4), g.randint(1, 4))",
        "tests": [
            {"args": [["FWW", "WW.", ".WW"]]},
            {"args": [["FWW", ".WW", "W.W"]]},
            {"args": [["F.F", "..."]]},
            {"args": [["W"]], "cat": "edge"},
            {"args": [["."]], "cat": "edge"},
            {"args": [["FWWWWF"]], "cat": "constraint"},
            {"gen": "(lambda g: [['F' + g[0][1:]] + g[1:]])(grid(250, 250, 0.85, 291, 'W', '.'))", "cat": "large", "size": "250 x 250"},
        ],
        "pitfalls": [
            {
                "mistake": "wrong_details",
                "q": "pond = ['FWWWWF']. Your code runs a BFS from the first F, then another from the second, and takes the max time. What's wrong?",
                "options": ["It answers 5 but both ends freeze toward the middle, so it's 2", "Nothing, it's correct", "It answers -1", "It crashes"],
                "answer": 0,
                "why": "Frost spreads from every source at the same time. Seed the queue with all sources at time 0 so each cell gets its distance to the nearest one.",
            },
        ],
    },
    {
        "id": "bfs-multi-b",
        "family": "bfs-multi",
        "pattern": "bfs_dfs",
        "pool": "practice",
        "title": "Nearest Exit",
        "difficulty": 3,
        "statement": """
A building floor is a list of equal-length strings: `'E'` is an exit, `'.'` is open floor and `'#'` is a wall. From any cell you can step up, down, left or right
onto non-wall cells. Each open floor cell's distance is the fewest steps to its **nearest** exit.

Return the largest such distance over all open floor cells that can reach some exit. Ignore cells that can't reach any exit. If no open floor cell can reach an exit, return `0`.

- `1 <= rows, cols <= 250`
""",
        "fn": "worst_evacuation",
        "params": ["floor"],
        "clue": "distance to the nearest of many targets, for every cell",
        "crux": "Instead of a BFS from every floor cell, run one BFS backwards from all exits at once. Each cell is first reached from its nearest exit, so its BFS layer is its distance; the last layer is the answer.",
        "crux_keywords": ["multi-source", "exits", "all", "backwards", "bfs", "nearest", "layer", "once"],
        "hints": [
            "A BFS from each of 60,000 floor cells is far too slow. Can you search from the other side?",
            "Distance from a cell to its nearest exit = distance from the nearest exit to that cell. Start one BFS with every exit at distance 0.",
            "Multi-source BFS from all exits.",
            "q = deque(all E cells, dist 0); seen = those cells; best = 0\nwhile q:\n    pop (r, c, d)\n    for each '.' neighbor not seen: mark, best = d + 1, push (.., d + 1)\nreturn best",
        ],
        "solution": """
from collections import deque
def worst_evacuation(floor):
    R, C = len(floor), len(floor[0])
    seen = [[False] * C for _ in range(R)]
    q = deque()
    for r in range(R):
        for c in range(C):
            if floor[r][c] == "E":
                seen[r][c] = True
                q.append((r, c, 0))
    best = 0
    while q:
        r, c, d = q.popleft()
        for nr, nc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
            if 0 <= nr < R and 0 <= nc < C and floor[nr][nc] == "." and not seen[nr][nc]:
                seen[nr][nc] = True
                best = d + 1
                q.append((nr, nc, d + 1))
    return best
""",
        "brute": """
from collections import deque
def worst_evacuation(floor):
    R, C = len(floor), len(floor[0])
    best = 0
    for sr in range(R):
        for sc in range(C):
            if floor[sr][sc] != ".":
                continue
            seen = {(sr, sc)}
            q = deque([(sr, sc, 0)])
            while q:
                r, c, d = q.popleft()
                if floor[r][c] == "E":
                    best = max(best, d)
                    break
                for nr, nc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
                    if 0 <= nr < R and 0 <= nc < C and floor[nr][nc] != "#" and (nr, nc) not in seen:
                        seen.add((nr, nc))
                        q.append((nr, nc, d + 1))
    return best
""",
        "rand": "lambda g: (lambda r, c: [[''.join(g.choice('E....#') for _ in range(c)) for _ in range(r)]])(g.randint(1, 4), g.randint(1, 5))",
        "tests": [
            {"args": [["E..", ".#.", "..E"]]},
            {"args": [["E....", "####.", "....."]]},
            {"args": [["..#E"]]},
            {"args": [["E"]], "cat": "edge"},
            {"args": [["..."]], "cat": "edge"},
            {"args": [["E.#.."]], "cat": "edge"},
            {"gen": "[[('E' + r[1:]) if i % 50 == 0 else r for i, r in enumerate(grid(250, 250, 0.75, 301))]]", "cat": "large", "size": "250 x 250"},
        ],
    },
    # ---------------------------------------------------------------- held-out assessment
    {
        "id": "as-bfs-lock",
        "family": "as-bfs-lock",
        "pattern": "bfs_dfs",
        "pool": "assessment",
        "title": "Combination Lock",
        "difficulty": 3,
        "statement": """
A lock has 4 wheels, each showing a digit `0`-`9`, and starts at `"0000"`. One move turns one wheel up or down by one (wrapping `9` to `0` and `0` to `9`).
The lock jams if it ever shows a combination in `deadends`. Return the fewest moves to reach `target`, or `-1` if impossible
(including when `"0000"` itself is a dead end).

- `0 <= len(deadends) <= 500`; all combinations are 4-digit strings
""",
        "fn": "open_lock",
        "params": ["deadends", "target"],
        "clue": "fewest moves between states, each move costs one",
        "crux": "Each 4-digit combination is a node with 8 neighbors (one wheel up or down). Fewest equal-cost moves means BFS from '0000', skipping dead ends.",
        "crux_keywords": ["bfs", "state", "node", "neighbors", "8", "queue", "fewest", "dead ends"],
        "hints": [
            "What are the 'places' you can be in, and what are the moves between them?",
            "There are 10,000 combinations. Each has 8 neighbors. All moves cost 1.",
            "BFS over combinations, starting from '0000', never entering a dead end.",
            "if '0000' in dead: return -1\nq = deque([('0000', 0)]); seen = {'0000'}\nwhile q:\n    s, d = q.popleft()\n    if s == target: return d\n    for each of 8 neighbors not seen or dead: push (nb, d + 1)\nreturn -1",
        ],
        "solution": """
from collections import deque
def open_lock(deadends, target):
    dead = set(deadends)
    if "0000" in dead:
        return -1
    seen = {"0000"}
    q = deque([("0000", 0)])
    while q:
        s, d = q.popleft()
        if s == target:
            return d
        for i in range(4):
            digit = int(s[i])
            for step in (1, -1):
                nb = s[:i] + str((digit + step) % 10) + s[i + 1:]
                if nb not in seen and nb not in dead:
                    seen.add(nb)
                    q.append((nb, d + 1))
    return -1
""",
        "brute": """
def open_lock(deadends, target):
    dead = set(deadends)
    if "0000" in dead:
        return -1
    INF = float("inf")
    states = [f"{i:04d}" for i in range(10000) if f"{i:04d}" not in dead]
    d = {s: INF for s in states}
    d["0000"] = 0
    changed = True
    while changed:
        changed = False
        for s in states:
            for i in range(4):
                for step in (1, -1):
                    nb = s[:i] + str((int(s[i]) + step) % 10) + s[i + 1:]
                    if nb in d and d[nb] + 1 < d[s]:
                        d[s] = d[nb] + 1
                        changed = True
    return -1 if d.get(target, INF) == INF else d[target]
""",
        "tests": [
            {"args": [["0201", "0101", "0102", "1212", "2002"], "0202"]},
            {"args": [["8888"], "0009"]},
            {"args": [["8887", "8889", "8878", "8898", "8788", "8988", "7888", "9888"], "8888"]},
            {"args": [["0000"], "8888"], "cat": "edge"},
            {"args": [[], "0000"], "cat": "edge"},
            {"args": [[], "5555"]},
        ],
    },
]
