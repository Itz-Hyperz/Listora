CREATE DATABASE IF NOT EXISTS listora;
USE listora;

CREATE TABLE guilds (
    guildid varchar(255),
    guildname TEXT,
    guildpreview TEXT,
    description TEXT,
    inviteurl TEXT,
    bumps INT,
    bumpsalltime INT,
    bumpingusers TEXT,
    sponsored boolean,
    featured boolean,
    website TEXT,
    tags TEXT
);

CREATE TABLE bots (
    botid varchar(255),
    sponsored boolean,
    featured boolean,
    botname TEXT,
    botpreview TEXT,
    bumps INT,
    bumpsalltime INT,
    bumpingusers TEXT,
    description TEXT,
    inviteurl TEXT,
    website TEXT,
    tags TEXT
);

CREATE TABLE blacklisted (
    uniqueid varchar(255),
    type INT, # 1 = User, 2 = Server
    name TEXT,
    reason TEXT,
    logourl TEXT,
    evidenceurl TEXT
);

CREATE TABLE tags (
    uniqueid TEXT,
    name TEXT,
    icon TEXT
);

CREATE TABLE apikeys (
    apikey TEXT,
    userid TEXT,
    recentuses INT
);

CREATE TABLE staff(
    userid varchar(255)
);

-- Conversions
ALTER DATABASE listora CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_520_ci;
ALTER TABLE guilds CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_520_ci;
ALTER TABLE bots CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_520_ci;
ALTER TABLE blacklisted CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_520_ci;
ALTER TABLE tags CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_520_ci;
ALTER TABLE apikeys CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_520_ci;
ALTER TABLE staff CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_520_ci;
INSERT INTO staff (userid) VALUES ('704094587836301392');