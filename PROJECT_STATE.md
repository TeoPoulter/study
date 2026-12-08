# Study in Madinah project state

Website: https://studyinmadinah.uk/
Source: https://github.com/TeoPoulter/study
Published homepage source: index.html

On 6 December 2026 the public homepage matched index.html on main byte for byte. GitHub reported a successful Pages deployment for commit c37020e89545. The addition of these instructions is a documentation change.

## Continuing work

At the start of a task, fetch the latest branch and compare it with the live deployment. When passing work on, record the following.

- Task and intended result
- Branch and latest pushed application commit
- Changes made and checks run
- Preview or live URL and what was verified
- Next concrete step or open question

## Faculty study guides, 8 December 2026

The unlisted faculty menu is in faculties.html. It shows twelve bilingual faculty cards in distinct colours. The Sharīʿah card opens its guide. Selecting one of the other eleven reveals “(Coming soon)” on its card. Replace that disclosure with a guide link when the faculty curriculum is ready. All three Sharīʿah pages link back to the menu.

The subjects, books and summary pages use Jekyll permalinks and share the faculty guide stylesheet and script. Keep the menu and the guides out of public navigation and the sitemap. The curriculum follows the 1447 AH programme guide. Show the courses by year and semester and keep sources in a closed section at the bottom. The detailed reading list groups course texts, teaching notes and supporting references. The Summary lists the individual titles explicitly designated as main references, with a separate lecturer-reported fiqh text and course booklets. Source icons link each entry to the evidence for its role. The Qur’an course names explain memorisation and recitation.

## Vellum

Vellum is hosted at /vellum/ using production release 96925ea45a16 and its existing Supabase project. Its offline worker is scoped to /vellum/. Named screens use Jekyll permalinks. The root 404 handles Vellum set and session links before they reach the app. Preserve the route bootstrap when updating the release. Guest progress is local to each origin and can be moved through Settings using full backup export and restore.
