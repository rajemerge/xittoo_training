# Xittoo Sewa – Free Technician Training registration

Next.js + Prisma 7 + MySQL. Registration form, admin dashboard (`/admin/login`), Cloudflare Turnstile captcha.

## Run it

```bash
npm install            # also runs `prisma generate`
cp .env.example .env   # fill in DATABASE_URL, Turnstile keys and the ADMIN_* values you already use
npm run db:push        # creates the tables (new database only, see "Upgrading" for an existing one)
mysql -u USER -p DATABASE < prisma/sql/seed_catalogue.sql   # starting trainings + locations
npm run dev
```

## Trainings and locations

A person can register for several trainings, and picks exactly one location for each of them.

| Table | Purpose |
| --- | --- |
| `Training` | A training program (`id` is a readable code, e.g. `home-appliance`, `ac-hvac`). |
| `Location` | A place (`banepa`, `lokanthali-thimi`, ...). |
| `TrainingLocation` | Which locations offer which training. Set `isActive` to `false` to close one. |
| `RegistrationTraining` | One row per training a person picked, with the ONE location chosen for it. |

- The form shows the trainings from the database as checkboxes. Ticking one shows its own radio buttons with its locations,
  and every training keeps an independent choice.
- `RegistrationTraining` is unique on (registration, training), so a training can never have two locations. A composite foreign key to
  `TrainingLocation` means a location can only be saved for a training that is really offered there.
- To add a training, a location, or one more location for a training, insert rows (see the comments at the bottom of
  `prisma/sql/seed_catalogue.sql`, or use `npm run db:studio`). It shows on the form immediately.
  A training only appears when it has at least one active location.

### Request / response

`GET /api/trainings` returns what the form shows:

```json
{ "trainings": [ { "id": "home-appliance", "name": "Home Appliance Repair & Maintenance", "duration": "2 months",
                    "locations": [ { "id": "banepa", "name": "Banepa", "address": "Kavrepalanchok" } ] } ] }
```

`POST /api/register` receives the usual personal fields plus:

```json
{ "trainings": [ { "training_id": "home-appliance", "location_id": "banepa" },
                 { "training_id": "ac-hvac", "location_id": "lokanthali-thimi" } ] }
```

## Upgrading an existing database (one training per registration -> many, one location each)

Your existing registrations are kept: `HOME_APPLIANCE` becomes Home Appliance at Banepa, and `AC_HVAC` becomes AC / HVAC at Lokanthali, Thimi.

```bash
mysqldump -u USER -p DATABASE > backup.sql                                         # 1. back up
mysql -u USER -p DATABASE < prisma/sql/migrate_to_multi_training.sql               # 2. migrate (prints two numbers that must match)
npx prisma generate                                                                # 3. regenerate the client
npm run db:push                                                                    # 4. optional: reconciles index names, changes no data
```

The SQL file only drops the old `training` column after copying every registration into `RegistrationTraining`.
