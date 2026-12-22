# How the app is doing

Google's testers and the first people in Managua will not write bug reports.
The app counts a short list of steps and says what broke, so the team can see
where people stop.

- **What is counted:** the names in `APP_COUNTS` (`src/config/app-health.ts`).
  A name that is not there is refused, so a new count is a decision in review.
- **What is stored:** `app_counts` (day, name, version, how many) and
  `app_failures` (the program's message and place, scrubbed of addresses,
  numbers and emails, with how often).
- **What is never stored:** who, which phone, which network. The network's
  hash is used only to refuse a flood and is not kept with the counts.
- **How long:** `keepDays` (60). The hourly `tick` deletes the rest, together
  with neighbours' old words about cuts.
- **Where:** `/admin/app`, for anyone with `moderation.queue.read`, beside the
  reports that have no other queue (Roxi and "No vas solo").

The phone sends it in one small message when the app goes to the background,
to `POST /api/mobile/v1/health`, which always answers an empty 204.
