-- CreateTable
CREATE TABLE `EventShareSave` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `shareId` INTEGER NOT NULL,
    `userId` INTEGER NOT NULL,
    `eventId` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `EventShareSave_eventId_key`(`eventId`),
    INDEX `EventShareSave_userId_idx`(`userId`),
    UNIQUE INDEX `EventShareSave_shareId_userId_key`(`shareId`, `userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `EventShareSave` ADD CONSTRAINT `EventShareSave_shareId_fkey` FOREIGN KEY (`shareId`) REFERENCES `EventShare`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EventShareSave` ADD CONSTRAINT `EventShareSave_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EventShareSave` ADD CONSTRAINT `EventShareSave_eventId_fkey` FOREIGN KEY (`eventId`) REFERENCES `Event`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
