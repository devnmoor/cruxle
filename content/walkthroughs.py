"""Walkthrough notes: the "why" behind the key lines of each reference solution.

The build (scripts/walkthroughs.py) runs every practice problem's reference
solution on one small example and narrates each executed line with the actual
numbers. These notes add the reasoning a strong candidate would say out loud.

  "example": index of the test (with literal args) to trace; default 0
  "args":    a custom example instead; the build checks it against the brute force
  "notes":   {line text: note}. The text must match exactly one line of the
             solution, or be "@N" for line N when the text repeats. A note can be {"yes": ..., "no": ...} for an if/while
             line, chosen by how the condition came out on that run.
  "windows": [[list, left, right], ...] to shade a range between two pointers
"""

WALKTHROUGHS = {
    # ------------------------------------------------------------------ two pointers
    "tp-pair-a": {
        "args": [[1, 3, 4, 6, 9], 9],
        "notes": {
            "lo, hi = 0": "Put one pointer on the smallest number and one on the largest.",
            "while lo < hi": {"yes": "The pointers are on two different lockers, so there's a pair to check.", "no": "The pointers met: every pair has been ruled out."},
            "s = nums[lo] + nums[hi]": "Add the two ends.",
            "if s == target": {"yes": "That's exactly the target: a pair exists.", "no": "Not the target yet."},
            "if s < target": {"yes": "Too small.", "no": "Too big."},
            "lo += 1": "nums[lo] can't reach the target even with the largest number left, so drop it: move lo right.",
            "hi -= 1": "nums[hi] overshoots even with the smallest number left, so drop it: move hi left.",
        },
        "windows": [["nums", "lo", "hi"]],
    },
    "tp-pair-b": {
        "notes": {
            "lo, hi = 0": "Start with the cheapest and the most expensive item.",
            "best = -1": "No pair fits yet.",
            "s = prices[lo] + prices[hi]": "Price the current pair.",
            "if s <= budget": {"yes": "It fits the budget.", "no": "Over budget."},
            "best = max(best, s)": "Keep the largest total that fits so far.",
            "lo += 1": "Every pair with a cheaper partner than hi totals less, so the cheap item has had its best pair: move lo right.",
            "hi -= 1": "The expensive item is over budget even with the cheapest one left, so it's out: move hi left.",
        },
        "windows": [["prices", "lo", "hi"]],
    },
    "tp-walls-a": {
        "args": [[1, 8, 6, 2, 5, 4, 8, 3, 7]],
        "notes": {
            "lo, hi = 0": "Start with the widest barrel: the first and last planks.",
            "best = max(best, (hi - lo)": "Water level is set by the shorter plank; capacity is width times that height.",
            "if heights[lo] < heights[hi]": {"yes": "The left plank is shorter, so it's the one limiting the water.", "no": "The right plank is the shorter one (or they're equal)."},
            "lo += 1": "Keeping the short left plank and moving inward only loses width, so it has had its best barrel: move lo.",
            "hi -= 1": "The right plank caps the water and only gets narrower barrels from here: move hi.",
            "return best": "The best capacity seen across all the barrels that could win.",
        },
        "windows": [["heights", "lo", "hi"]],
    },
    "tp-walls-b": {
        "notes": {
            "lo, hi = 0": "Start with the two towers farthest apart.",
            "best = max(best, (pos[hi] - pos[lo])": "The banner is as wide as the gap and as tall as the shorter tower.",
            "if h[lo] < h[hi]": {"yes": "The left tower is shorter: it's the limit.", "no": "The right tower is shorter (or equal): it's the limit."},
            "lo += 1": "Any banner keeping the short left tower is narrower and no taller, so move past it.",
            "hi -= 1": "Same argument for the right tower: move past it.",
        },
        "windows": [["h", "lo", "hi"]],
    },
    "tp-triples-a": {
        "notes": {
            "a = sorted(cal)": "Sort first, so a sum that's too small or too big tells you which pointer to move.",
            "best = a[0] + a[1] + a[2]": "Any triple will do as a starting guess.",
            "for i in range(n - 2)": "Fix the first dish; find the best pair for it among the dishes after it.",
            "lo, hi = i + 1, n - 1": "The pair search starts from both ends of the remaining dishes.",
            "s = a[i] + a[lo] + a[hi]": "Total calories for this triple.",
            "if (abs(s - goal), s) < (abs(best - goal), best)": {"yes": "Closer to the goal than the best so far.", "no": "Not closer than the best so far."},
            "best = s": "Remember this total.",
            "lo += 1": "Too few calories: a bigger middle dish raises the total.",
            "hi -= 1": "Too many calories: a smaller last dish lowers it.",
        },
        "windows": [["a", "lo", "hi"]],
    },
    "tp-triples-b": {
        "notes": {
            "a = sorted(sticks)": "Sorted, so the longest side of a triple is easy to fix.",
            "for k in range(len(a) - 1, 1, -1)": "Fix a[k] as the longest side and count pairs of shorter sticks below it.",
            "lo, hi = 0, k - 1": "Pair search over the sticks shorter than a[k].",
            "if a[lo] + a[hi] > a[k]": {"yes": "These two beat the longest side, so they make a triangle.", "no": "Too short together: no triangle with a[lo]."},
            "count += hi - lo": "Every stick between lo and hi is at least a[lo], so all hi - lo of them also work with a[hi]. Count the whole batch.",
            "hi -= 1": "a[hi] has been counted with every partner that works; move on.",
            "lo += 1": "a[lo] is too short even with the longest partner left; drop it.",
        },
        "windows": [["a", "lo", "hi"]],
    },
    # ------------------------------------------------------------------ sliding window
    "sw-distinct-a": {
        "notes": {
            "last = {}": "last remembers where each song was last played.",
            "start = best = 0": "The window of unique songs starts at 0.",
            "if s in last and last[s] >= start": {"yes": "This song already appears inside the window: a repeat.", "no": "No repeat inside the window."},
            "start = last[s] + 1": "Jump the window's start just past the earlier copy, so the window is unique again.",
            "last[s] = i": "Record where this song was just played.",
            "best = max(best, i - start + 1)": "The window from start to i has no repeats; keep the longest.",
        },
        "windows": [["songs", "start", "i"]],
    },
    "sw-distinct-b": {
        "notes": {
            "count[b] = count.get(b, 0) + 1": "Add the bead at right to the window and count its color.",
            "while len(count) > k": {"yes": "More than k colors in the window: shrink it from the left.", "no": "At most k colors: the window is valid."},
            "c = beads[left]": "The bead about to leave the window.",
            "del count[c]": "That color is gone from the window entirely.",
            "left += 1": "Move the left edge in.",
            "best = max(best, right - left + 1)": "This window is valid; keep the longest.",
        },
        "windows": [["beads", "left", "right"]],
    },
    "sw-fixed-a": {
        "notes": {
            "s = sum(steps[:k])": "Total of the first k days: the first window.",
            "for i in range(k, len(steps))": "Slide the window one day to the right.",
            "s += steps[i] - steps[i - k]": "Add the day coming in and subtract the day going out, instead of re-adding all k days.",
            "best = max(best, s)": "Keep the best week so far.",
        },
        "windows": [],
    },
    "sw-fixed-b": {
        "notes": {
            "loud = [1 if r > limit else 0 for r in readings]": "Mark each reading 1 if it's over the limit, so a window's loud count is just a sum.",
            "c = sum(loud[:k])": "Loud readings in the first window.",
            "c += loud[i] - loud[i - k]": "Slide one step: count the reading coming in, drop the one going out.",
            "best = min(best, c)": "Keep the quietest window.",
        },
    },
    "sw-short-a": {
        "notes": {
            "best = len(fuel) + 1": "Start with an impossible length, meaning no run found yet.",
            "total += f": "Grow the window to include tank right.",
            "while total >= need": {"yes": "Enough fuel: record this run, then try a shorter one by dropping from the left.", "no": "Not enough fuel yet: keep growing."},
            "best = min(best, right - left + 1)": "This run has enough fuel; keep the shortest.",
            "total -= fuel[left]": "Remove the leftmost tank from the window.",
            "left += 1": "Move the left edge in.",
            "return 0 if best": "No run found means 0; otherwise the shortest run.",
        },
        "windows": [["fuel", "left", "right"]],
    },
    "sw-short-b": {
        "args": [[0, 1, 1, 2, 0], 3],
        "notes": {
            "if count[f] == 0": {"yes": "A flavor the window didn't have yet.", "no": "The window already has this flavor."},
            "have += 1": "One more distinct flavor in the window.",
            "while have == m": {"yes": "Every flavor is in the window: record it, then shrink from the left.", "no": "Some flavor is missing: keep growing."},
            "best = min(best, right - left + 1)": "Valid window; keep the shortest.",
            "g = flavors[left]": "The cup about to leave the window.",
            "have -= 1": "That was the last cup of its flavor, so the window is missing a flavor again.",
            "left += 1": "Move the left edge in.",
        },
        "windows": [["flavors", "left", "right"]],
    },
    # ------------------------------------------------------------------ hash map
    "hm-pairs-a": {
        "notes": {
            "first = {}": "first maps a price to the earliest index where it appeared.",
            "need = card - p": "The price that would complete this pair.",
            "if need in first": {"yes": "We've already seen the partner: done.", "no": "Partner not seen yet."},
            "return [first[need], j]": "Earlier index first, then this one.",
            "first[p] = j": "Remember this price in case a later item needs it.",
        },
    },
    "hm-pairs-b": {
        "notes": {
            "seen = {}": "seen counts how many shifts of each length came before.",
            "pairs += seen.get(day - h, 0)": "Every earlier shift of length day - h pairs with this one.",
            "seen[h] = seen.get(h, 0) + 1": "Now count this shift for the ones after it.",
        },
    },
    "hm-prefix-a": {
        "notes": {
            "seen = {0: 1}": "Running totals seen so far. The empty prefix has total 0.",
            "total += x": "Running total up to this entry.",
            "count += seen.get(total - k, 0)": "A stretch ending here sums to k exactly when an earlier running total was total - k. Count them all.",
            "seen[total] = seen.get(total, 0) + 1": "Record this running total.",
        },
    },
    "hm-prefix-b": {
        "notes": {
            "first = {0: -1}": "first remembers the earliest point each balance appeared. Balance 0 is there before the first game.",
            "bal += 1 if r == \"W\" else -1": "Wins add 1, losses subtract 1.",
            "if bal in first": {"yes": "This balance appeared before, so the games in between have equal wins and losses.", "no": "A new balance: remember where it first appeared."},
            "best = max(best, i - first[bal])": "Length of that even stretch; keep the longest.",
            "first[bal] = i": "Only the first time matters, since it gives the longest stretch.",
        },
    },
    "hm-bucket-a": {
        "notes": {
            "key = \"\".join(sorted(w))": "Anagrams have the same letters, so sorting them gives the same key.",
            "counts[key] = counts.get(key, 0) + 1": "Drop the word in its crate.",
            "return max(counts.values(), default=0)": "The fullest crate.",
        },
    },
    "hm-bucket-b": {
        "notes": {
            "key = tuple((ord(c) - ord(w[0])) % 26 for c in w)": "Each letter's distance from the first letter (wrapping z to a). Shifted words share this key.",
            "counts[key] = counts.get(key, 0) + 1": "Drop the word in its club.",
            "return max(counts.values(), default=0)": "The largest club.",
        },
    },
    # ------------------------------------------------------------------ binary search
    "bs-count-a": {
        "notes": {
            "return [bisect_left(arrivals, t) for t in queries]": "arrivals is sorted, so binary search finds how many came strictly before t in O(log n): that's bisect_left's position.",
        },
    },
    "bs-count-b": {
        "notes": {
            "return [bisect_right(scores, hi) - bisect_left(scores, lo) for lo, hi in queries]": "Scores at most hi, minus scores below lo, leaves the scores in the band. Two binary searches per question.",
        },
    },
    "bs-answer-a": {
        "args": [[3, 2, 2, 4, 1, 4], 3],
        "notes": {
            "def trips_needed(cap)": "The check: with this capacity, how many trips does loading in order take?",
            "if load + w > cap": {"yes": "This box doesn't fit, so start a new trip.", "no": "It fits on the current trip."},
            "lo, hi = max(weights), sum(weights)": "The answer is between the heaviest box (it must fit) and everything at once (one trip).",
            "mid = (lo + hi) // 2": "Try the capacity halfway between.",
            "if trips_needed(mid) <= trips": {"yes": "Few enough trips, so mid works. Maybe smaller works too: search the lower half, keeping mid.", "no": "Too many trips: mid is too small, and so is anything below it."},
            "lo = mid + 1": "Search above mid.",
            "return lo": "lo and hi met at the smallest capacity that works.",
        },
    },
    "bs-answer-b": {
        "notes": {
            "lo, hi = 1, max(pages)": "Reading max(pages) per hour finishes any chapter in one hour, so the answer is at most that.",
            "mid = (lo + hi) // 2": "Try the speed halfway between.",
            "if sum((p + mid - 1) // mid for p in pages) <= hours": {"yes": "Hours needed at this speed fit: mid works, so look for something slower.", "no": "Too many hours: mid is too slow, and so is anything slower."},
            "lo = mid + 1": "Only faster speeds are left.",
            "return lo": "The slowest speed that finishes in time.",
        },
    },
    "bs-rot-a": {
        "notes": {
            "mid = (lo + hi) // 2": "Look at the middle.",
            "if times[mid] == t": {"yes": "Found it.", "no": "Not here."},
            "if times[lo] <= times[mid]": {"yes": "The left half is in order (no wrap inside it).", "no": "The wrap is in the left half, so the right half is in order."},
            "if times[lo] <= t < times[mid]": {"yes": "t is inside the sorted left half: search there.", "no": "t isn't in the sorted left half: search the right half."},
            "if times[mid] < t <= times[hi]": {"yes": "t is inside the sorted right half: search there.", "no": "t isn't in the sorted right half: search the left half."},
        },
    },
    "bs-rot-b": {
        "notes": {
            "if times[mid] > times[hi]": {"yes": "The middle is bigger than the end, so the wrap point is to the right of mid.", "no": "mid to hi is in order, so the earliest time is at mid or to its left."},
            "lo = mid + 1": "Search right of mid.",
            "hi = mid": "Keep mid; it might be the earliest.",
            "return lo": "lo and hi met at the earliest time.",
        },
    },
    # ------------------------------------------------------------------ BFS / DFS
    "bfs-path-a": {
        "notes": {
            "if grid[0][0] == \"#\" or": {"yes": "The start or the goal is a building, so there's no route.", "no": "Start and goal are both open."},
            "dist = [[-1] * C for _ in range(R)]": "dist will hold each cell's distance from the start; -1 means not reached yet.",
            "q = deque([(0, 0)])": "The queue holds cells to explore, nearest first. It starts with the start.",
            "while q": {"yes": "Cells are waiting: explore the next one.", "no": "Nothing left to explore and the goal was never reached."},
            "r, c = q.popleft()": "Take the cell that's waited longest: the closest one not yet explored.",
            "if r == R - 1 and c == C - 1": {"yes": "The goal. BFS reaches cells in order of distance, so this is the fewest steps.", "no": "Not the goal yet."},
            "if 0 <= nr < R and": {"yes": "Inside the grid, open, and new: one step farther than this cell.", "no": "Off the grid, a building, or already reached: skip it."},
            "q.append((nr, nc))": "It gets explored after every closer cell.",
            "return dist[r][c]": "The fewest steps to the goal.",
        },
    },
    "bfs-path-b": {
        "args": [4, [[1, 2]], [0, 0], [3, 3]],
        "notes": {
            "bad = {(r, c) for r, c in blocked}": "A set of blocked squares, so checking one is instant.",
            "seen = {s}": "Squares already queued, so none is explored twice.",
            "q = deque([(s, 0)])": "Queue of (square, moves so far), nearest first.",
            "(r, c), d = q.popleft()": "The closest square not yet explored.",
            "if (r, c) == t": {"yes": "Reached the goal; BFS order makes this the fewest moves.", "no": "Not the goal yet."},
            "if 0 <= nr < n and": {"yes": "On the board, not blocked, not seen: a new square one move farther.", "no": "Off the board, blocked, or already seen."},
        },
    },
    "bfs-comp-a": {
        "args": [[[1, 1, 0], [0, 0, 1]]],
        "notes": {
            "if grid[r][c] == 1 and not seen[r][c]": {"yes": "Land nobody has visited: a new island.", "no": "Water, or part of an island already counted."},
            "count += 1": "Count the island once, then mark all of it.",
            "stack = [(r, c)]": "Depth-first: explore this island from here.",
            "x, y = stack.pop()": "Take the most recently found land cell.",
            "if 0 <= nx < R and": {"yes": "Unvisited land next door: same island.", "no": "Off the map, water, or already visited."},
            "return count": "Each island was counted once, when first found.",
        },
    },
    "bfs-comp-b": {
        "notes": {
            "adj = [[] for _ in range(n)]": "Each student's list of friends.",
            "adj[a].append(b)": "Friendship goes both ways.",
            "if not seen[s]": {"yes": "Student s isn't in any group found so far: a new group.", "no": "Already in a counted group."},
            "groups += 1": "Count the group, then visit everyone in it.",
            "u = stack.pop()": "Visit the next student in this group.",
            "if not seen[v]": {"yes": "A friend not visited yet: same group.", "no": "Already visited."},
        },
    },
    "bfs-multi-a": {
        "args": [["FW", "WW"]],
        "notes": {
            "g = [list(row) for row in pond]": "A copy we can mark as it freezes.",
            "q.append((r, c, 0))": "Every frozen cell starts in the queue at minute 0: all of them spread at once.",
            "water += 1": "Count the water to know if it all freezes.",
            "r, c, t = q.popleft()": "The cell that froze earliest.",
            "if 0 <= nr < R and": {"yes": "Water next to ice: it freezes one minute later.", "no": "Not water (or off the pond)."},
            "best = t + 1": "The latest minute anything froze so far.",
            "return best if water == 0 else -1": "All water frozen means the answer is the last minute; otherwise some water is cut off.",
        },
    },
    "bfs-multi-b": {
        "args": [["E.", ".#"]],
        "notes": {
            "q.append((r, c, 0))": "Every exit starts in the queue at distance 0, so each spot is reached from its nearest exit.",
            "r, c, d = q.popleft()": "The closest spot not yet expanded.",
            "if 0 <= nr < R and": {"yes": "Open floor not reached yet: one step farther from an exit.", "no": "Off the floor, a wall, or reached already."},
            "best = d + 1": "The farthest walk to an exit so far.",
        },
    },
    # ------------------------------------------------------------------ heap
    "heap-kth-a": {
        "args": [[4, 5, 8, 2, 3], 2],
        "notes": {
            "if len(heap) < k": {"yes": "Fewer than k readings kept: keep this one.", "no": "Already keeping k."},
            "heapq.heappush(heap, x)": "The heap keeps the k loudest; its top heap[0] is the quietest of them.",
            "elif x > heap[0]": {"yes": "Louder than the quietest kept reading, so it belongs in the top k.", "no": "Not loud enough for the top k."},
            "heapq.heapreplace(heap, x)": "Swap out the quietest kept reading for this one.",
            "out.append(heap[0] if len(heap) == k else -1)": "The k-th loudest is the quietest of the top k: the heap's top.",
        },
    },
    "heap-kth-b": {
        "notes": {
            "heapq.heappush(heap, -x)": "Store prices negated, so the heap's top is the most expensive of the k cheapest.",
            "elif x < -heap[0]": {"yes": "Cheaper than the priciest kept offer: it belongs in the k cheapest.", "no": "Not cheap enough."},
            "heapq.heapreplace(heap, -x)": "Swap out the priciest kept offer.",
            "out.append(-heap[0] if len(heap) == k else -1)": "The k-th cheapest is the priciest of the k cheapest.",
        },
    },
    "heap-greedy-a": {
        "notes": {
            "h = [-r for r in rocks]": "Python's heap gives the smallest, so store rocks negated to get the heaviest.",
            "a = -heapq.heappop(h)": "The heaviest rock.",
            "b = -heapq.heappop(h)": "The second heaviest.",
            "heapq.heappush(h, -(a - b))": "They don't cancel: the leftover rock goes back in.",
            "return -h[0] if h else 0": "The last rock's weight, or 0 if none is left.",
        },
    },
    "heap-greedy-b": {
        "notes": {
            "heapq.heapify(h)": "A min-heap of rope lengths.",
            "a = heapq.heappop(h)": "Shortest rope.",
            "b = heapq.heappop(h)": "Second shortest.",
            "cost += a + b": "Joining them costs their total length.",
            "heapq.heappush(h, a + b)": "The joined rope goes back in. Joining short ropes first keeps long lengths from being paid for again and again.",
        },
    },
    "heap-regret-a": {
        "notes": {
            "for d, end in sorted(jobs, key=lambda j: j[1])": "Take jobs in order of deadline.",
            "heapq.heappush(heap, -d)": "Tentatively take this job (the heap tracks taken jobs, longest on top).",
            "t += d": "Time used so far.",
            "if t > end": {"yes": "Past the deadline: drop the longest job taken so far, which frees the most time.", "no": "Still on time."},
            "t += heapq.heappop(heap)": "The popped value is minus the longest duration, so this subtracts it.",
            "return len(heap)": "Jobs still taken.",
        },
    },
    "heap-regret-b": {
        "notes": {
            "while reach < target": {"yes": "Can't reach the target yet: a stop is needed.", "no": "The target is in reach."},
            "while i < len(stations) and stations[i][0] <= reach": {"yes": "A station within reach: remember its charge as an option.", "no": "No more stations in reach."},
            "heapq.heappush(heap, -stations[i][1])": "Options are kept biggest-charge first.",
            "if not heap": {"yes": "No station in reach at all: stuck.", "no": "There are stations to choose from."},
            "reach += -heapq.heappop(heap)": "Stop at the biggest station passed so far: it extends reach the most.",
            "stops += 1": "Count the stop.",
        },
    },
    # ------------------------------------------------------------------ intervals
    "iv-merge-a": {
        "notes": {
            "for s, e in sorted(bookings)": "Sorted by start, an overlap can only be with the last merged booking.",
            "if out and s <= out[-1][1]": {"yes": "Starts before the last booking ends: they overlap.", "no": "Starts after the last one ends: a separate booking."},
            "out[-1][1] = max(out[-1][1], e)": "Merge by stretching the last booking's end.",
            "out.append([s, e])": "Start a new merged booking.",
        },
    },
    "iv-merge-b": {
        "notes": {
            "for s, e in sorted(ranges)": "Go through ranges by start time.",
            "if cur_e is None or s > cur_e": {"yes": "A gap before this range: the current block is finished.", "no": "Overlaps or touches the current block."},
            "@7": "Add the finished block's length.",
            "@12": "Add the last block's length.",
            "cur_s, cur_e = s, e": "Start a new block.",
            "cur_e = max(cur_e, e)": "Extend the block.",
        },
    },
    "iv-overlap-a": {
        "notes": {
            "starts = sorted(s for s, _ in meetings)": "All start times, in order.",
            "ends = sorted(e for _, e in meetings)": "All end times, in order. Which meeting ends doesn't matter, only when.",
            "while ends[j] <= s": {"yes": "A meeting ended by now, freeing a room.", "no": "No more rooms free up before this start."},
            "rooms -= 1": "Give that room back.",
            "rooms += 1": "This meeting takes a room.",
            "best = max(best, rooms)": "The most rooms in use at once.",
        },
    },
    "iv-overlap-b": {
        "notes": {
            "events.append((b, r))": "Riders board at b.",
            "events.append((l, -r))": "Riders leave at l.",
            "events.sort()": "Process in time order. At the same time, leaving (negative) sorts first.",
            "load += d": "Riders on board right now.",
            "best = max(best, load)": "The busiest moment so far.",
        },
    },
    "iv-pick-a": {
        "notes": {
            "last_end = float(\"-inf\")": "Nothing picked yet.",
            "for s, e in sorted(talks, key=lambda t: t[1])": "Earliest end first: it leaves the most room for later talks.",
            "if s >= last_end": {"yes": "Starts after the last picked talk ends: take it.", "no": "Clashes with the last picked talk: skip it."},
            "last_end = e": "The next talk must start after this one ends.",
        },
    },
    "iv-pick-b": {
        "notes": {
            "for l, r in sorted(dancers, key=lambda d: d[1])": "Go by where each dancer's range ends.",
            "if l > last": {"yes": "The last spotlight doesn't reach this dancer: add one.", "no": "Already lit by the last spotlight."},
            "last = r": "Put the spotlight as far right as possible (at this range's end), so it covers the most later dancers.",
        },
    },
    # ------------------------------------------------------------------ 1-D DP
    "dp-skip-a": {
        "notes": {
            "prev2 = prev1 = 0": "Best pay up to two houses back and one house back.",
            "prev2, prev1 = prev1, max(prev1, prev2 + p)": "Either skip this house (keep prev1) or light it (prev2 + p, since the neighbor must be skipped). Then shift both back one.",
            "return prev1": "Best pay over all houses.",
        },
    },
    "dp-skip-b": {
        "notes": {
            "best = [0] * (n + 1)": "best[i] = most pay using the first i shifts.",
            "take = pay[i - 1] + (best[i - 3] if i >= 3 else 0)": "Work shift i: its pay plus the best ending at least two shifts earlier.",
            "best[i] = max(best[i - 1], take)": "Better of skipping shift i or working it.",
        },
    },
    "dp-ways-a": {
        "notes": {
            "ways[0] = 1": "One way to stand at the bottom: do nothing.",
            "ways[i] = sum(ways[i - h] for h in hops if h <= i) % MOD": "The last hop into step i was one of the allowed hops, so add up the ways to reach each step it came from.",
            "return ways[n]": "Ways to reach the top.",
        },
    },
    "dp-ways-b": {
        "args": ["226"],
        "notes": {
            "ways = [1] + [0] * n": "ways[i] = ways to decode the first i digits. The empty prefix has one.",
            "if signal[i - 1] != \"0\"": {"yes": "The last digit alone is a letter (1-9).", "no": "A lone 0 isn't a letter."},
            "ways[i] += ways[i - 1]": "Decode it alone, after any decoding of the digits before.",
            "if i >= 2 and 10 <= int(signal[i - 2:i]) <= 26": {"yes": "The last two digits make a letter (10-26).", "no": "The last two digits don't make a letter."},
            "ways[i] += ways[i - 2]": "Decode them together, after any decoding of the rest.",
        },
    },
    "dp-min-a": {
        "notes": {
            "fewest = [0] + [INF] * amount": "fewest[x] = fewest coins for amount x. INF means not possible yet.",
            "if c <= x and fewest[x - c] + 1 < fewest[x]": {"yes": "Using coin c last beats the best so far.", "no": "Coin c doesn't help here."},
            "fewest[x] = fewest[x - c] + 1": "One coin plus the best way to make the rest.",
            "return -1 if fewest[amount] == INF else fewest[amount]": "INF means the amount can't be made.",
        },
    },
    "dp-min-b": {
        "args": [6],
        "notes": {
            "squares = [k * k for k in range(1, isqrt(n) + 1)]": "Every tile size that could fit.",
            "fewest = [0] + [n + 1] * n": "fewest[x] = fewest tiles for area x.",
            "if s > x": {"yes": "Tile too big; bigger ones are too, so stop.", "no": "This tile fits."},
            "if fewest[x - s] + 1 < best": {"yes": "Ending with this tile beats the best so far.", "no": "No better."},
            "fewest[x] = best": "Best over every last tile.",
        },
    },
}
