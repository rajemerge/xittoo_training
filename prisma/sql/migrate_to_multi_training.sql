-- Upgrade an EXISTING database from "one training per registration" to
-- "many trainings per registration, one location each".
--
-- 1. BACK UP FIRST:   mysqldump -u USER -p DATABASE > backup.sql
-- 2. Run this file:   mysql -u USER -p DATABASE < prisma/sql/migrate_to_multi_training.sql
-- 3. Then:            npx prisma generate
--
-- Existing registrations keep their training and are linked to the location that training used before:
--   HOME_APPLIANCE -> Home Appliance Repair & Maintenance at Banepa
--   AC_HVAC        -> AC / HVAC at Lokanthali, Thimi
-- Nothing is deleted until the very last statement, and you can compare the two numbers printed in step 4 first.
--
-- A NEW database does not need this file: run `npm run db:push`, then seed_catalogue.sql.

-- ---------- 1. New tables ----------
CREATE TABLE `Training` (
    `id` VARCHAR(64) NOT NULL,
    `name` VARCHAR(150) NOT NULL,
    `description` VARCHAR(255) NULL,
    `duration` VARCHAR(60) NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `Location` (
    `id` VARCHAR(64) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `address` VARCHAR(255) NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `TrainingLocation` (
    `trainingId` VARCHAR(64) NOT NULL,
    `locationId` VARCHAR(64) NOT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    INDEX `TrainingLocation_locationId_idx`(`locationId`),
    PRIMARY KEY (`trainingId`, `locationId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `RegistrationTraining` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `registrationId` INTEGER NOT NULL,
    `trainingId` VARCHAR(64) NOT NULL,
    `locationId` VARCHAR(64) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    INDEX `RegistrationTraining_trainingId_locationId_idx`(`trainingId`, `locationId`),
    UNIQUE INDEX `RegistrationTraining_registrationId_trainingId_key`(`registrationId`, `trainingId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `TrainingLocation`
    ADD CONSTRAINT `TrainingLocation_trainingId_fkey` FOREIGN KEY (`trainingId`) REFERENCES `Training`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    ADD CONSTRAINT `TrainingLocation_locationId_fkey` FOREIGN KEY (`locationId`) REFERENCES `Location`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `RegistrationTraining`
    ADD CONSTRAINT `RegistrationTraining_registrationId_fkey` FOREIGN KEY (`registrationId`) REFERENCES `Registration`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    ADD CONSTRAINT `RegistrationTraining_trainingId_locationId_fkey` FOREIGN KEY (`trainingId`, `locationId`) REFERENCES `TrainingLocation`(`trainingId`, `locationId`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------- 2. Starting catalogue ----------
INSERT INTO `Training` (`id`, `name`, `description`, `duration`, `isActive`, `sortOrder`) VALUES
  ('home-appliance', 'Home Appliance Repair & Maintenance', 'AC, washing machine, fridge, vacuum cleaner, gas geyser and kitchen chimney', '2 months', true, 1),
  ('ac-hvac',        'AC / HVAC',                           NULL,                                                                        NULL,       true, 2);

INSERT INTO `Location` (`id`, `name`, `address`, `isActive`, `sortOrder`) VALUES
  ('banepa',           'Banepa',            'Kavrepalanchok', true, 1),
  ('lokanthali-thimi', 'Lokanthali, Thimi', 'Bhaktapur',      true, 2);

INSERT INTO `TrainingLocation` (`trainingId`, `locationId`, `isActive`) VALUES
  ('home-appliance', 'banepa',           true),
  ('ac-hvac',        'lokanthali-thimi', true);

-- ---------- 3. Move existing registrations over ----------
INSERT INTO `RegistrationTraining` (`registrationId`, `trainingId`, `locationId`, `createdAt`)
SELECT `id`,
       CASE `training` WHEN 'HOME_APPLIANCE' THEN 'home-appliance' WHEN 'AC_HVAC' THEN 'ac-hvac' END,
       CASE `training` WHEN 'HOME_APPLIANCE' THEN 'banepa'         WHEN 'AC_HVAC' THEN 'lokanthali-thimi' END,
       `createdAt`
FROM `Registration`
WHERE `training` IN ('HOME_APPLIANCE', 'AC_HVAC');

-- ---------- 4. Check before continuing: these two numbers must match ----------
SELECT (SELECT COUNT(*) FROM `Registration`)         AS registrations,
       (SELECT COUNT(*) FROM `RegistrationTraining`) AS migrated_rows;

-- ---------- 5. Remove the old single-training column (only after the check above) ----------
ALTER TABLE `Registration` DROP COLUMN `training`;
