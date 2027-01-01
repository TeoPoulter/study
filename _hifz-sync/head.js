// Server for the unlisted Hifz timer (/hifz/): keeps the timer in step between the app and the iPhone button, and sends the
// reminders. Cloudflare Worker `hifz-sync`, D1 database `hifz` bound as DB, cron */15 * * * *.
// Built from head.js + ../hifz/core.js + body.js by build.sh. Deploy worker.js by pasting it into the dashboard editor.
