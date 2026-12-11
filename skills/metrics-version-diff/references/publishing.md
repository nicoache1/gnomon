# Offering an audit and an issue

The report stays the only file that leaves the machine. An issue or comment is the one exception, and only with the developer's yes. Only axes classified as a suspect measurement qualify. Practice gaps belong to the developer, not to gnomon: if the developer thinks one is a measurement error, reclassify it as suspect with the reason, and it takes this path.

1. **Offer.** After the five-line chat reply, add one line offering to run `skills/miraudit` on the axes left for an audit and to draft an issue from what it confirms. Load miraudit from the same repository and ref as this skill. If the developer says no or does not answer, stop.
2. **Audit.** Run miraudit on those axes, on the same window. Only its `findings[]` can become an issue. When it confirms nothing, say so and stop.
3. **Check for an existing issue.** For each finding, search the open issues: `gh issue list --repo <repo> --state open --search "<axis or signal name>"`. When one already covers it, draft a comment with the new numbers on that issue. Otherwise draft a new issue.
4. **Draft.** Use miraudit's Phase 5 (`scripts/render-issue.py`). Do not write the draft by hand. It holds axis and signal names, contract IDs, the window and numbers. Never a prompt, a path, a session id, or a project or repository name from the corpus.
5. **Publish only on a second yes.** Show the whole draft and wait for approval of that exact text. Publish it with `gh issue create` or `gh issue comment`, then return the link.
