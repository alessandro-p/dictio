## Earlier reviews

This workflow has reviewed this pull request before. {{REVIEWS}} holds those
reviews, oldest first, each finding with its replies. A reply is by a person on
the project or by the rework agent, which posts under a person's account. What
changed since the last review, leaving out what came from the base branch:

`git log --reverse -p --remerge-diff --ignore-missing HEAD ^origin/{{BASE_REF}} ^{{REVIEWED}}`

Give both sub-agents this section and the label definitions under Output.

- Check each earlier finding, and every claim in its replies, against the code.
  It is settled when the code fixes it, or when a reply gives a reason that
  holds. Report it again only if it is an `issue` and isn't settled, and say
  what is still missing. The others are still in their threads.
- An earlier finding without a label counts as an `issue`. If you think it isn't
  one, say so in the summary of its axis instead of dropping it.
- Review what changed since in full. On older code, report only an `issue`.
- When you ask for the opposite of what an earlier review asked for, say so in
  the finding, and why.
