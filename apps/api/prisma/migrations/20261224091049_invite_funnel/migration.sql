-- CreateTable
CREATE TABLE `FunnelDaily` (
    `day` DATE NOT NULL,
    `source` ENUM('INVITE', 'EVENT_SHARE', 'WELCOME') NOT NULL,
    `step` ENUM('VIEW', 'LOGIN') NOT NULL,
    `count` INTEGER NOT NULL DEFAULT 0,

    PRIMARY KEY (`day`, `source`, `step`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
