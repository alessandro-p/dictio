## Earlier reviews

This workflow has reviewed this pull request before. {{REVIEWS}} holds those
reviews, oldest first, each finding with the replies by people on the project.
What changed since the last one, leaving out what came from the base branch:

`git log --reverse -p --remerge-diff {{NEW_COMMITS}}`

Give both sub-agents this section.

- Check each earlier finding against the code and its replies. It is settled
  when the code fixes it, or when a reply gives a reason that holds. Report it
  again only if it is an `issue` and isn't settled, and say what is still
  missing. The others are still in their threads.
- Review what changed since in full. On older code, report only an `issue`.
- When you ask for the opposite of what an earlier review asked for, say so in
  the finding, and why.
