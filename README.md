# Diffreel

Video editor for AI coding sessions: turns a session from Claude Code, Cursor, Codex, Devin or Kiro into an edited video.

React Router 8, React 19, Vite, Tailwind 4, and SQLite through Drizzle. Needs Node 22.22 or newer.

## Run it

```bash
npm install
npm run db:push   # creates sqlite.db
npm run dev       # http://localhost:5173
```

`npm run typecheck` and `npm run lint` check the code. `npm run db:studio` opens the database.

## Where things are

- `app/routes/home.tsx`: the landing page. Its sections are in `app/landing/`.
- `app/routes/waitlist.ts`: saves the waitlist form.
- `skills.md`: the design rules and tokens. Read it before changing a screen, and add to it when something is decided.
- `app/app.css`: Tailwind and the design tokens, as `bg-surface`, `text-now`, `bg-clip` and so on.
- `app/db/schema.ts`, `app/server/db.ts`: the tables, and the only code that reads or writes them.
- `public/assets/`: the landing page's styles and scripts. They are separate from Tailwind.

The landing page's scripts start once per page load, so link to and from it with `reloadDocument`.
