# The House Menu (Beta)

The households edition of The House Menu: people sign up, start a household, invite others with a link or code, and share one dinner menu, with ratings, notes, cooking history and a weekly plan.

It's a static site with no build step. Data lives in this edition's own Supabase project. Until `config.js` is filled in, the page runs as a preview with sample data. See `SETUP.md` in the project folder.

Each screen has its own address, like `/house-menu-beta/week` or `/house-menu-beta/join/<code>`. GitHub Pages answers those with `404.html`, which is the same page as `index.html` plus a `<base>` line so its files load from the site's folder. Keep the two in step when `index.html` changes.
