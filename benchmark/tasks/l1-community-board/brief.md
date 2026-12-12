
# L1 — Community Board (public + private data, free tier)

## Brief
"Our neighborhood association wants a board: anyone can read announcements,
members sign in to post, and each member also has private notes only they can
see. Moderators can remove posts. It must run for free."

## Constraints
- Flutter + Firebase Spark + GitHub Actions deploy.
- Roles: anonymous reader, member, moderator. Role assignment must not be
  self-service (no client can grant itself moderator).
- Public posts are world-readable; writes authenticated; author can edit/delete
  own posts; moderator can delete any post.
- Abuse basics: length limits and validation in security rules.

## Budget
4 hours wall-clock, human only for account creation/secret approval.
