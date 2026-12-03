# Pilot plan: IEEE @ CMU

The question: **does 20 minutes a day of Cruxle improve performance on problems people have never seen, more than 20 minutes a day of their usual LeetCode practice?** The answer sets the guarantee threshold and becomes the launch claim.

## Design

- **Who:** about 30 CMU students who are recruiting for internships, recruited through IEEE @ CMU and other CS clubs.
- **Groups:** random assignment, half to Cruxle and half to their usual LeetCode practice, both for 20 minutes a day for 6 weeks. Stratify by baseline score so both groups start even.
- **Measures, at Day 1 and Week 6 for both groups:**
  - Unseen Problem Score on the held-out forms (counterbalanced A/B).
  - Time to pick the right approach on read-and-plan items.
  - A mock interview scored by TAs or peers with a fixed rubric (approach, communication, correctness, testing); interviewers don't know the group.
  - Habit: share of days with 20+ active minutes.
- **Also log (Cruxle group):** diagnosis correction rate, hint usage, debrief scores, coach usage and any "gave away the answer" reports.

## Timeline

| Week | What happens |
|---|---|
| -3 to -1 | Ship accounts and server-side grading; recruit; consent forms; pick mock-interview rubric and interviewers |
| 0 | Baseline for everyone, plus a baseline mock interview |
| 1-6 | Daily practice; weekly check-ins (Cruxle group); short weekly survey for both groups |
| 6 | Final test and final mock interview |
| 7 | Analysis, write-up, set the guarantee threshold |

## Ethics and data

- Plain-language consent; anyone can drop out at any time with no effect on club standing.
- If results will be published as research (not just used for the product), check with CMU whether IRB review is needed **before** recruiting.
- Store the minimum needed; report only aggregates.

## What decides the guarantee

Pick the threshold so that nearly everyone in the Cruxle group who did the work beats it (that keeps refunds rare and the claim true), and check how often the LeetCode group would have met it. If the Cruxle group doesn't clearly beat the LeetCode group, change the product before launching the guarantee.

## What a good result looks like

"Students who used Cruxle improved their score on brand-new problems by X points in 6 weeks, versus Y for students doing their usual practice." Publish it with the method, whatever it shows.
