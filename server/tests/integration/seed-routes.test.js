import { execFile } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import app from '../../src/app.js';
import { q } from '../../src/db.js';
import { resetDb, makeUser } from '../helpers.js';

// The seed is a script, so each test runs it as a child process. The child inherits
// DATABASE_URL and ALU_TEST_SCHEMA from this test run (tests/env.js and tests/globalSetup.js),
// so it writes only to the schema this run owns and never to a real database.
const SEED = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'src', 'seed.js');
const runSeed = () => new Promise((resolve, reject) => {
  execFile(process.execPath, [SEED], { env: process.env, timeout: 120000 }, (err, stdout, stderr) => {
    if (err) reject(new Error(`seed failed: ${err.message}\n${stderr}`));
    else resolve(stdout);
  });
});

const ROW_COUNTS = `SELECT
  (SELECT count(*)::int FROM users) AS users,
  (SELECT count(*)::int FROM providers) AS providers,
  (SELECT count(*)::int FROM matter_routes) AS routes,
  (SELECT count(*)::int FROM guides) AS guides,
  (SELECT count(*)::int FROM dispute_ladder_steps) AS ladder,
  (SELECT count(*)::int FROM document_checklists) AS checklists,
  (SELECT count(*)::int FROM emergency_contacts) AS contacts`;
const counts = async () => (await q(ROW_COUNTS))[0];

const RNP = 'Rwanda National Police, motor vehicle inspection (Control Technique), Remera';
const DGIE = 'Directorate General of Immigration and Emigration';
const route = async (matterType) => (await q(
  `SELECT r.*, p.name AS forum_name FROM matter_routes r JOIN providers p ON p.id = r.first_forum_id
    WHERE r.matter_type = $1`, [matterType]))[0];
const entry = async (name) => (await q('SELECT * FROM providers WHERE name = $1', [name]))[0];

beforeEach(async () => { await resetDb(); });

describe('the residence permit route', () => {
  it('reproduces the live route: first office and 15 days from the day of arrival', async () => {
    await runSeed();
    const r = await route('residence_permit');
    expect(r.forum_name).toBe(DGIE);
    expect(r.deadline_days).toBe(15);
    expect(r.deadline_runs_from).toBe('the day you arrived in Rwanda');
    expect(r.area).toBe('immigration');
  });

  it('does not overwrite a route an admin has already changed', async () => {
    await runSeed();
    await q(`UPDATE matter_routes SET deadline_days = 5, deadline_runs_from = 'the day of expiry'
              WHERE matter_type = 'residence_permit'`);
    await runSeed();
    const r = await route('residence_permit');
    expect(r.deadline_days).toBe(5);
    expect(r.deadline_runs_from).toBe('the day of expiry');
  });
});

describe('the Rwanda National Police vehicle inspection entry', () => {
  it('is a draft, with no invented languages, hours or fee, and says what is not confirmed', async () => {
    await runSeed();
    const e = await entry(RNP);
    expect(e.status).toBe('draft');
    expect(e.type).toBe('other');
    expect(e.address).toBe('Remera, Kigali');
    expect(e.hours).toBeNull();
    expect(e.languages).toBeNull();
    expect(e.address_note).toMatch(/not yet confirmed/i);
    expect(e.address_note).toMatch(/project author/i);
    expect(e.official_source_url).toBe('https://irembo.gov.rw/user/citizen/service/rnp/motor_vehicle_inspection_appointment');
  });

  it('keeps an existing row as the admin left it (published, with its own address)', async () => {
    await runSeed();
    const { user: lawyer } = await makeUser('legal_expert');
    await q(`UPDATE providers SET status = 'published', verified_by = $1, verified_at = now(),
                                  address = 'Control Technique, Remera, Kigali'
              WHERE name = $2`, [lawyer.id, RNP]);
    await runSeed();
    const e = await entry(RNP);
    expect(e.status).toBe('published');
    expect(e.address).toBe('Control Technique, Remera, Kigali');
  });
});

describe('the Cars and driving route', () => {
  it('is a draft in the vehicles area, sends people to the inspection office, and has no deadline', async () => {
    await runSeed();
    const r = await route('vehicle_inspection');
    expect(r.status).toBe('draft');
    expect(r.area).toBe('vehicles');
    expect(r.forum_name).toBe(RNP);
    expect(r.deadline_days).toBeNull();
    expect(r.deadline_runs_from).toBeNull();
    expect(r.deadline_note).toBeNull();
    expect(r.steps).toHaveLength(2);
    expect(r.steps[0]).toMatch(/Irembo/);
    expect(r.steps[1]).toMatch(/Remera/);
  });

  it('is not listed while it is a draft, and is listed under vehicles once the route and its office are published', async () => {
    await runSeed();
    const TITLE = 'I need a technical inspection for my vehicle';
    let list = (await request(app).get('/api/directory/routes').expect(200)).body;
    expect(list.map((x) => x.title)).not.toContain(TITLE);

    // A published route needs a verifier and so does a published body. The admin is one.
    const { user: admin } = await makeUser('admin');
    await q(`UPDATE providers SET status = 'published', verified_by = $1, verified_at = now() WHERE name = $2`,
      [admin.id, RNP]);
    await q(`UPDATE matter_routes SET status = 'published', verified_by = $1, verified_at = now()
              WHERE matter_type = 'vehicle_inspection'`, [admin.id]);
    list = (await request(app).get('/api/directory/routes').expect(200)).body;
    const found = list.find((x) => x.title === TITLE);
    expect(found).toBeDefined();
    expect(found.area).toBe('vehicles');
  });
});

describe('what the seed publishes', () => {
  it('publishes no directory entry, route, guide or dispute step', async () => {
    await runSeed();
    const [{ n }] = await q(`SELECT
      (SELECT count(*)::int FROM providers WHERE status = 'published') +
      (SELECT count(*)::int FROM matter_routes WHERE status = 'published') +
      (SELECT count(*)::int FROM guides WHERE status = 'published') +
      (SELECT count(*)::int FROM dispute_ladder_steps WHERE status = 'published') AS n`);
    expect(n).toBe(0);
  });

  it('queues the dispute ladder as four drafts', async () => {
    await runSeed();
    const rows = await q("SELECT status FROM dispute_ladder_steps");
    expect(rows).toHaveLength(4);
    rows.forEach((r) => expect(r.status).toBe('draft'));
  });
});

describe('running the seed twice', () => {
  it('adds no rows the second time', async () => {
    await runSeed();
    const first = await counts();
    await runSeed();
    expect(await counts()).toEqual(first);
    expect(first.providers).toBeGreaterThan(0);
    expect(first.routes).toBe(11);
  }, 60000);
});

describe('the ALU routes', () => {
  it('sends conduct and residence matters to ALU offices first, as drafts', async () => {
    await runSeed();
    const conduct = await route('alu_conduct');
    const residence = await route('alu_residence');
    expect(conduct.forum_name).toBe('ALU Disciplinary Committee (Report Breach of Conduct)');
    expect(residence.forum_name).toBe('ALU Residential Life');
    expect(conduct.status).toBe('draft');
    expect(residence.status).toBe('draft');
  });

  it('points ALU students to ALU Immigration Support before Irembo', async () => {
    await runSeed();
    const r = await route('residence_permit');
    expect(r.steps[0]).toMatch(/ALU Immigration Support/);
    expect((await entry('ALU Immigration Support')).status).toBe('draft');
  });
});
