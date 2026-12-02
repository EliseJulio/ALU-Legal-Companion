# ALU Legal Companion

A web platform that helps ALU students and staff find the right legal help in Rwanda.

It brings together five things:

- **Lawyers** who can take a matter.
- **Consultants** who give advice.
- **Organisations** that solve legal problems such as Abunzi committees, labour inspectors and legal aid offices.
- **Recommendations** that tell a person which body a matter must go to first with the steps and the deadline.
- **Tracking and follow-ups** for a person's own matters with reminders before a deadline.
- **Ask AI**, a small feature that answers a question in a few sentences using only the published guides. It stores nothing, names its source guides and refuses when no guide matches. It needs a Gemini API key (see Deployment).

Capstone project by Elise Julio HAKIZIMANA, BSc Software Engineering, African Leadership University, Rwanda.

GitHub: https://github.com/EliseJulio/ALU-Legal-Companion

Live website: https://alu-legal-companion-qu8w.onrender.com

Live API and its documentation: https://alu-legal-companion.onrender.com/api/docs

Figma designs: https://www.figma.com/design/qQwmLeedehTnVPjx0cDJyu

Demo video: https://docs.google.com/document/d/1uJ3P1m0gzIfPTzAp2jOerD2FcY8s8pMm5xwarBX27TU/edit?usp=sharing

Technical report (PDF, 4 pages): [docs1/ALU_Legal_Companion_Technical_Report.pdf](docs1/ALU_Legal_Companion_Technical_Report.pdf)

## Why it exists

Rwanda publishes its laws but ordinary people find them hard to use. A student with a legal problem often does not know which office must hear it first. Going to the wrong one can mean being turned away or missing a deadline. This platform shows where each kind of matter goes first, with the law behind it, the steps and the deadline. It also lets a person ask a legal expert a question without giving their name.

## The rule that matters most

**Nothing is shown to the public until an authorized administrator has checked and published it.** That covers every guide, directory entry and route. Administrators create, edit, publish and withdraw legal-information content; legal experts provide consultations, appointments and matter support. If a published guide is edited it leaves the site at once and comes back only when an administrator publishes it again. The database refuses a published row that has no publisher. A real person answers every question sent to a legal expert. Ask AI is a small helper, it answers only from published guides, shows the guide it used and says it may be wrong.

## Stack

- **Backend:** Node.js 20 or newer, Express 4 (ES modules), REST under `/api`
- **Database:** PostgreSQL 16, plain SQL through `pg`
- **Frontend:** React, Vite and Tailwind CSS
- **Calls:** a one-to-one WebRTC call between the two browsers. A small Cloudflare Worker (`signaling/`) passes the set-up messages and Cloudflare Realtime supplies a relay when a direct connection is blocked. Nothing is recorded
- **Tests:** Jest and Supertest for the API, Vitest and Testing Library for the pages, Playwright for the browser, Vitest for the Worker

## Technical requirements

| Part | Version used | Notes |
|---|---|---|
| Node.js | 24 (used for every test run and for CI) | The server runs on 20 or newer. The client tests need a recent Node. They failed on an older Node 20 build |
| PostgreSQL | 16 | Any 14 or newer should work. Tested on 16 |
| Express | 4.19 | With `helmet`, `cors`, `express-rate-limit`, `jsonwebtoken`, `bcryptjs`, `nodemailer`, `swagger-ui-express` |
| React | 19.2 | With React Router 7, Vite 8 and Tailwind CSS 3.4 |
| Test tools | Jest 29, Vitest 4, Playwright 1.64 | Playwright needs its browser: `npx playwright install chromium` |
| Hardware | Any computer that runs Node 20 | 4 GB of memory is enough. No GPU needed |
| Browsers | Chromium | The browser tests run in Chromium only (`client/playwright.config.js`) |

## Repository layout

```
server/
  src/
    routes/       one file for each part of the API (auth, directory, guides, matters, documents, ...)
    services/     the rules: routing, reminders, anonymous code, document encryption, email, search
    middleware/   login and roles, rate limits, input checks
    migrations/   42 numbered SQL files (001 to 042) that build the database tables
    openapi.js    the Swagger description of every route
  tests/          integration and unit tests against a real database
client/
  src/
    pages/        one file for each screen (57)
    components/   parts used by many screens (over 80)
    lib/          the API caller, login state, dates and small helpers
  tests/          component tests and browser tests
signaling/        the Cloudflare Worker that passes the set-up messages of a call, its tests and its README
docs1/            API specification, database design, test plan and the technical report
.github/          the CI workflow that runs the tests on every push and the scheduled job that runs the reminders
render.yaml       how the live version is deployed
```

## Run it on your own computer

This takes about 15 minutes the first time. Every step below was written for a reviewer who has never seen the project.

### 1. Install the prerequisites

| What | Version | Windows | macOS | Ubuntu / Debian |
|---|---|---|---|---|
| Git | any recent | https://git-scm.com/download/win | `xcode-select --install` | `sudo apt install git` |
| Node.js (includes npm) | 24 recommended, 20 or newer works for the server | https://nodejs.org (LTS installer) | `brew install node@24` or https://nodejs.org | https://nodejs.org or `nvm install 24` |
| PostgreSQL | 16 (14 or newer works) | https://www.postgresql.org/download/windows/ (remember the password you give the `postgres` user) | `brew install postgresql@16 && brew services start postgresql@16` | `sudo apt install postgresql` |

Check them:

```bash
git --version
node --version      # v20 or newer
psql --version      # 14 or newer
```

On Windows, if `psql` is not found, add `C:\Program Files\PostgreSQL\<version>\bin` to your PATH (for example `...\PostgreSQL\18\bin`) or use the "SQL Shell (psql)" app installed with PostgreSQL.

### 2. Get the code

```bash
git clone https://github.com/EliseJulio/ALU-Legal-Companion.git
cd ALU-Legal-Companion
```

### 3. Create the databases (once)

```bash
psql -U postgres -c "CREATE USER alu WITH PASSWORD 'alu_dev' CREATEDB;"
psql -U postgres -c "CREATE DATABASE alu_legal OWNER alu;"
psql -U postgres -c "CREATE DATABASE alu_legal_test OWNER alu;"
```

`alu_legal` runs the app and `alu_legal_test` is used only by the tests. On macOS with Homebrew, use your own user name instead of `-U postgres` if that role does not exist.

### 4. Set up and start the server (first terminal)

```bash
cd server
npm install
cp .env.example .env              # Windows PowerShell: Copy-Item .env.example .env
```

Open `server/.env` and fill in two values. Generate each with this command and paste the output:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

| Setting | What to put | Why |
|---|---|---|
| `JWT_SECRET` | the generated value (64 characters) | Signs logins. The server refuses to start without it |
| `DOCUMENT_KEY` | a second generated value (64 hex characters) | Encrypts files attached to a matter. Without it uploads answer 503 and the rest still works |

Leave everything else empty. `DATABASE_URL` already points to the database from step 3. Every other setting is optional and listed in [`server/README.md`](server/README.md).

```bash
npm run migrate                                   # applies the 42 migrations that build the tables
NODE_ENV=development npm run seed                 # PowerShell: $env:NODE_ENV='development'; npm run seed
npm run dev                                       # http://localhost:4000
```

Check it: open http://localhost:4000/api/health (it answers `{"status":"ok"}`) and http://localhost:4000/api/docs (every route in Swagger).

### 5. Start the website (second terminal)

```bash
cd client
npm install
npm run dev                       # http://localhost:5173
```

`client/.env` is optional. Without it the website calls `http://localhost:4000/api`.

### 6. Sign in and make the demo content visible

The seed adds the content as drafts, because nothing reaches the public until an administrator publishes it. To see the public pages filled in:

1. Open http://localhost:5173 and sign in as the administrator (accounts below).
2. Open **Directory entries** in the admin menu (`/admin/providers`) and press **Publish** next to each draft entry. (Opening an entry and pressing **Publish entry** on its last step does the same.)
3. Open **Routes** (`/admin/routes`) and press **Publish** next to each draft route and dispute step. A route appears only when its first body is also published, so publish the entries first.
4. Open **Checklists** (`/admin/checklists`) and press **Publish** next to each draft. Open **Guides** (`/admin/guides`), open each guide, press **Next** to its last step and press **Publish guide**.
5. Sign out, or open a private window, and use the site as a visitor or as the student.

### Demo accounts

| Role | Email | Password |
|---|---|---|
| Administrator | admin@example.org | dev_admin_password |
| Legal expert | expert@example.org | dev_expert_password |
| Student | test.student@alustudent.com | dev_student_password |

These exist only on a local copy seeded with `NODE_ENV=development`. They do not work on the live site. With no mail settings the server prints every email link (verification, password reset, reminders) in its terminal, so every flow can be tried without a mail account.

### 7. Things to try

| As | Try | Where |
|---|---|---|
| Visitor | Answer the guided question and see where a matter goes first, with the law, the steps and the deadline | Directory |
| Visitor | Ask a legal expert a question without an account and keep the one-time code | Ask a legal expert |
| Legal expert | Set weekly hours so there are open slots | Calendar |
| Student | Book a consultation in an open slot, then move it to another time | Directory → the lawyer's entry |
| Legal expert | Accept the booking and admit the student from the waiting room when they join | Appointments |
| Student | Track a matter with a deadline, attach a document and share it with the lawyer | My matters |
| Legal expert | Read the shared matter and comment on the document | Shared matters |

### Optional features and what happens without them

| Feature | Settings it needs | Without them |
|---|---|---|
| Video calls inside the platform | `CALL_TICKET_SECRET`, `CALL_SIGNAL_URL` and the Worker in `signaling/` (see [`signaling/README.md`](signaling/README.md); `npx wrangler dev` runs it locally) | The consultation uses a Daily room if `DAILY_API_KEY` is set, otherwise the lawyer's Google Meet link |
| Real email | `SMTP_URL`, `MAIL_FROM` | Each email is printed in the server terminal |
| Ask AI | `GEMINI_API_KEY`, `GEMINI_MODEL` | The Ask AI page says it is not available; nothing else changes |
| Document uploads | `DOCUMENT_KEY` | Uploads answer 503 |

### Measure routing accuracy

With the server's database seeded and the routes published:

```bash
cd server
npm run evaluate:routing
```

It puts every situation in [`docs1/routing-test-set.json`](docs1/routing-test-set.json) through the same search a visitor uses and prints the share sent to the right first body. It reads the database and writes nothing.

## Troubleshooting

| Problem | Fix |
|---|---|
| `JWT_SECRET` error at start-up | Set it in `server/.env` to a generated value of at least 32 characters. The example values are refused on purpose |
| `password authentication failed for user "alu"` | Step 3 was not run, or `DATABASE_URL` in `server/.env` does not match the user and password you created |
| `npm run seed` refuses the demo passwords | Run it with `NODE_ENV=development` (PowerShell: `$env:NODE_ENV='development'; npm run seed`) |
| The website loads but every list is empty | The content is still draft. Publish it as in step 6 |
| `Port 5173 is in use` | Another dev server is running. Stop it. The website refuses another port on purpose so it never talks to the wrong app |
| The browser tests fail to start | Run `npx playwright install chromium` in `client/` once |
| On Windows the server tests stop without a summary | Run them in batches as described in [`server/README.md`](server/README.md) |
| The live site takes a minute to answer | The free host sleeps when idle. Wait and reload |

## Tests

| Layer | Tool | Count |
|---|---|---|
| API and database | Jest and Supertest against a real database | 124 tests in 10 files |
| Pages and components | Vitest and Testing Library | 106 tests in 15 files |
| Browser at phone width | Playwright with the API replaced by fixed replies | 13 tests in 5 files, run in Chromium (the default) |
| Call signaling Worker | Vitest | 97 tests in 3 files |

These are the key tests. The repository holds this set and further tests are kept outside it. CI runs four jobs on every push: the server, the client (tests, build and lint), the browser tests and the Worker. Measured on 2 December 2026: all 340 passed. The booking features were also walked through once against a real server, a real database and a real browser, with no stubs. [`docs1/TEST_PLAN.md`](docs1/TEST_PLAN.md) lists every test in this set.

```bash
cd server && npm test
cd client && npm test && npm run e2e
cd signaling && npm test
```

On Windows, run the server tests in batches of five files, as described in [`server/README.md`](server/README.md).

## Designs

The design is easy to read, usable on a phone and accessible by default. The built screens are the design record.

- Black, white and blue in a dark and a light theme, with red only for emergencies. A colour never carries a meaning alone.
- Every link and button is at least 44 by 44 pixels. Every control shows a focus ring.
- The emergency numbers link is on every page and the urgent numbers show even when the server is down.
- The disclaimer "Legal information not legal advice." is in every footer.

Figma mockups: https://www.figma.com/design/qQwmLeedehTnVPjx0cDJyu

## The live version

The platform is deployed on Render. Anyone can open the website and browse with no account.

| Part | Address | What to do there |
|---|---|---|
| Website | https://alu-legal-companion-qu8w.onrender.com | Use the platform. Start at the Directory (its guided questions say where a matter goes first) or the Legal guides. Register with an `@alustudent.com` or `@alueducation.com` address to track matters, book a consultation or save guides |
| API | https://alu-legal-companion.onrender.com | The server behind the website. `https://alu-legal-companion.onrender.com/api/health` answers `{"status":"ok"}` when it is running |
| API documentation | https://alu-legal-companion.onrender.com/api/docs | Every route, who may call it and what it returns. Each route can be tried from the page. The raw file is at `/api/openapi.json` |
| Database | PostgreSQL on Neon, AWS US West 2 (Oregon) | Private. Only the API connects to it |

Things to know when you use the live version:

- **Waking up.** On a free Render plan the server sleeps when nobody has used it for a while. The first request after that can take up to a minute. The database on Neon's free plan also pauses after 5 minutes without use and wakes on the next query.
- **Its own accounts.** The live site has its own accounts and passwords. The demo passwords in this file work only on a local copy.
- **Real email.** Verification links, password reset links, reminders and the notices about consultations and documents are really sent. The link in each email points to the live website.
- **Real data.** Whatever is entered on the live site is stored in the live database. Do not run the Postman collection against it. It creates records named "Postman" and signs in with the demo passwords.
- **Roles.** Only an administrator can publish. Legal experts join by an emailed invitation from an administrator.

## Privacy

The platform is designed with Rwanda's personal data protection law (Law No. 058/2021) in mind. The website has a Privacy page that says what is kept. In short:

- An anonymous question or booking stores no name, no email and no account. The person gets a one-time code, shown once.
- Anonymous questions answered more than 90 days ago and anonymous bookings whose slot was more than 90 days ago, are deleted.
- The database is on Neon in Oregon, United States, outside Rwanda.
- Files a person attaches to a matter are encrypted with AES-256-GCM before they are stored in the database. The key is kept only in the server's settings.
- Ask AI sends a question to Google only after the person ticks the box to agree. The platform keeps no chat log and no identity for it.

## Deployment

How the live version is set up and how to set up another one.

| Part | Where it runs | Notes |
|---|---|---|
| Website | A Render static site | Root folder `client`. Build with `npm ci && npm run build` and publish `dist`. Set `VITE_API_URL` to `https://alu-legal-companion.onrender.com/api` before the build. The address is baked in at build time, so a change needs a new build. Add a rewrite rule from `/*` to `/index.html` so a reload on a deep link works |
| API | A Render web service in Oregon | Root folder `server`. Build with `npm ci`. The start command is `npm run migrate && npm start`, because the free plan has no pre-deploy step. Health check path `/api/health`. `render.yaml` asks for the free plan. The service sleeps when idle |
| Database | PostgreSQL on Neon, AWS US West 2 (Oregon) | A Neon project on the free plan, in the same region as the API. The API uses the direct connection string (the host without `-pooler`, with `sslmode=require`), because the reminder job uses session locks that a pooled connection does not keep. The free plan does not expire. It allows 1 GB of storage and 100 compute hours a month, and the database pauses after 5 minutes without use. When the compute hours run out the database stops until the next month, and no data is deleted. The live database moved here from Render Postgres in December 2026, when the free Render database expired |
| Email | Your mail provider, over SMTP | Verification links, reminders and notices need real email. Set `SMTP_URL` to the provider and `MAIL_FROM` to a verified sender |
| Calls | A Cloudflare Worker in `signaling/` | Deploy with `npm run deploy` in `signaling/`. Set its secret with `npx wrangler secret put CALL_TICKET_SECRET`, the same value as the API's `CALL_TICKET_SECRET` |
| Scheduled jobs | GitHub Actions, `.github/workflows/jobs.yml` | Calls `POST /api/internal/run-jobs` every ten minutes. Needs the repository secrets `JOB_URL` and `JOB_SECRET` |

The file `render.yaml` describes the two Render parts, the API and the website. The database is not created by it. Most secret values are typed into the Render dashboard and are not stored in the file. The full list of settings, with defaults, is in [`server/README.md`](server/README.md).

Settings for the API on the host:

- `JWT_SECRET`: a random value of at least 32 characters. The server refuses a short value and the example values in the template. Never reuse a development value.
- `DATABASE_URL`: the managed database address. On Neon, use the direct connection string (the host without `-pooler`) with `sslmode=require`.
- `CORS_ORIGINS`: the website address and nothing else.
- `APP_URL`: the website address. Email links are built from it.
- `TRUST_PROXY`: `1` when the host puts one proxy in front of the server. This makes the rate limits see each person's real address.
- `REMINDERS`: leave empty to run the reminder check inside the server, which runs it every ten minutes while the server is awake. Two checks never run at once, so a reminder is not sent twice. Set it to `off` only if you run `npm run reminders` from a scheduled job instead.
- `JOB_SECRET`: at least 32 characters. It switches on `POST /api/internal/run-jobs`, which runs the deadline and consultation reminders and the clean-up of old anonymous records. The GitHub workflow `.github/workflows/jobs.yml` calls it every ten minutes, which also wakes a host that sleeps when idle. Add the same value as the GitHub secret `JOB_SECRET` and the full address of the route as the GitHub secret `JOB_URL`, for example `https://<api host>/api/internal/run-jobs`. The workflow fails with a message if either secret is empty. Shorter than 32 characters, the route answers 404.
- `DAILY_EMAIL_BUDGET`: how many optional emails a day may be sent (default 180, counted per day in Kigali). Sign-in, password, email-change, invitation, report-reply and consultation-accepted mail always goes. Deadline and consultation reminders, document notices and the request, decline, cancel and time-change notices stop at the budget.
- `NODE_ENV`: `production`. The server then refuses to start with no `CORS_ORIGINS` and never prints an email link in its log.
- `DOCUMENT_KEY`: 64 hex characters that encrypt the documents people attach to a matter. The encrypted files are kept in the database, so they survive a restart or a new deploy. With no key, uploads answer 503. Keep a copy somewhere safe. If it is lost, every stored document is lost with it.
- `GEMINI_API_KEY` and `GEMINI_MODEL`: optional. They switch on Ask AI. With either missing, Ask AI answers that it is not available and the rest of the site is unaffected. Copy a current free-tier model id from Google's model list, because Google retires model ids over time. `ASK_AI_DAILY_LIMIT` caps model calls a day (default 200).
- `CALL_TICKET_SECRET` and `CALL_SIGNAL_URL`: optional. Together they switch on calls held inside the platform. The secret must be at least 32 characters and the same value must be set on the Cloudflare Worker with `npx wrangler secret put CALL_TICKET_SECRET` in `signaling/`. The address must start with `wss://`. With either missing, a consultation uses a Daily room (which lasts until four hours after the appointment) if that is set up and otherwise the lawyer's Google Meet link. `CALL_TURN_KEY_ID` and `CALL_TURN_API_TOKEN` are optional and add a Cloudflare relay for networks that block a direct connection.
- `SEED_ADMIN_PASSWORD`, `SEED_EXPERT_PASSWORD` and `SEED_STUDENT_PASSWORD`: the passwords the seed gives the three demo accounts. Set your own before the first seed so the demo passwords never exist on a live database.

First release checklist:

1. Create the database and run `npm run migrate`.
2. Create the accounts by running `npm run seed` once with your own `SEED_*_PASSWORD` values set, so the demo passwords never exist in production. The seed adds the records as drafts and publishes nothing.
3. Invite the real legal experts from the admin pages and link each to their directory entry where appropriate.
4. Have an authorized administrator check and publish the guides, entries and routes. The public pages stay empty until they do.
5. Send a test verification email and a test reminder.
6. Check the urgent help page shows the right numbers.

## Changes after the defence (December 2026)

The defence panel asked for the project to build on the support ALU already offers and to stop calling content checked when no lawyer had reviewed it. These changes answer that:

- **ALU's own offices are in the directory.** ALU Immigration Support, the ALU Disciplinary Committee (Report Breach of Conduct) and ALU Residential Life are seeded as directory entries, from the services ALU publishes on its support site.
- **Matters that belong inside ALU go there first.** Two new routes send harassment or misconduct by a member of the ALU community to the Disciplinary Committee, and problems in an ALU residence to Residential Life. The residence permit route now tells an ALU student to start with ALU Immigration Support before applying on Irembo.
- **Honest labels.** A guide's legal-source box now says it was checked against the source by the site administrator and has not yet been reviewed by a lawyer.
- **Evaluation prepared.** A legal review workbook (34 situations for a blind routing answer key, the nine routes and thirteen guide statements to confirm) and an evaluation survey (legal confidence before and after use, and the full SUS) were prepared. A legal professional, Maître Hirwa Irakoze Ursule, reviewed the nine routes and thirteen factual statements from the two guides and confirmed that all of them were correct. She also completed the routing test: for every situation a route covers, her answer for the first body matched the platform. The evaluation survey is pending. The two ALU routes added after the defence were not part of the review.

## Documentation

- [`docs1/ALU_Legal_Companion_Technical_Report.pdf`](docs1/ALU_Legal_Companion_Technical_Report.pdf): scope against the proposal, how it works, testing and code quality
- [`docs1/API_SPEC.md`](docs1/API_SPEC.md): who may call each route and what it returns
- [`docs1/ERD.md`](docs1/ERD.md): the database tables and the rules the database enforces itself
- [`docs1/TEST_PLAN.md`](docs1/TEST_PLAN.md): what is tested, what the tests found and what is not tested
- [`server/README.md`](server/README.md): the API, its settings and the eight rules it enforces
- [`client/README.md`](client/README.md): the website, its pages and its design rules
- [`signaling/README.md`](signaling/README.md): the call Worker, its endpoints, its tickets and its settings
- [Live API documentation](https://alu-legal-companion.onrender.com/api/docs): every route in Swagger. The same description is in `server/src/openapi.js`
- [`server/ALU_Legal_Companion.postman_collection.json`](server/ALU_Legal_Companion.postman_collection.json): every route as a Postman collection with its checks. Use it on a development database only
