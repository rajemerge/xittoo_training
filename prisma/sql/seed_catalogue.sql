-- Starting catalogue: the trainings and locations the form offered before.
-- Safe to run more than once (INSERT IGNORE skips rows that already exist).
--
--   mysql -u USER -p DATABASE < prisma/sql/seed_catalogue.sql
--
-- Use this on a NEW database after `npm run db:push`.
-- On an EXISTING database use migrate_to_multi_training.sql instead (it includes this seed).

INSERT IGNORE INTO `Training` (`id`, `name`, `description`, `duration`, `isActive`, `sortOrder`) VALUES
  ('home-appliance', 'Home Appliance Repair & Maintenance', 'AC, washing machine, fridge, vacuum cleaner, gas geyser and kitchen chimney', '2 months', true, 1),
  ('ac-hvac',        'AC / HVAC',                           NULL,                                                                        NULL,       true, 2);

INSERT IGNORE INTO `Location` (`id`, `name`, `address`, `isActive`, `sortOrder`) VALUES
  ('banepa',           'Banepa',            'Kavrepalanchok', true, 1),
  ('lokanthali-thimi', 'Lokanthali, Thimi', 'Bhaktapur',      true, 2);

INSERT IGNORE INTO `TrainingLocation` (`trainingId`, `locationId`, `isActive`) VALUES
  ('home-appliance', 'banepa',           true),
  ('ac-hvac',        'lokanthali-thimi', true);

-- To offer a training at one more location, add a Location row (if new) and a link row, for example:
--   INSERT INTO `Location` (`id`, `name`, `sortOrder`) VALUES ('pokhara', 'Pokhara', 3);
--   INSERT INTO `TrainingLocation` (`trainingId`, `locationId`) VALUES ('home-appliance', 'pokhara');
-- It shows up on the form immediately. Set `isActive` = false on a link (or training/location) to close it.
