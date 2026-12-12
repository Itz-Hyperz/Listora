const passport = require('passport');
const multer = require('multer');
const bodyParser = require('body-parser');
const session = require('express-session');
const express = require("express");
const DiscordStrategy = require('passport-discord-faxes').Strategy;
const backend = require('./backend.js');

module.exports = async function(client, con, app) {

    passport.serializeUser(function(user, done) { done(null, user) });
    passport.deserializeUser(function(obj, done) { done(null, obj) });
    passport.use(new DiscordStrategy({
        clientID: client.config.website.oauthId,
        clientSecret: client.config.website.oauthToken,
        callbackURL: `${(client.config.website.domain.endsWith('/') ? client.config.website.domain.slice(0, -1) : client.config.website.domain)}/auth/discord/callback`,
        scope: ['identify', 'guilds', 'email'],
        prompt: 'consent'
    }, function(accessToken, refreshToken, profile, done) {
        process.nextTick(function() {
            return done(null, profile);
        });
    }));

    var multerStorage = multer.memoryStorage()
    app.use(multer({ storage: multerStorage }).any());
    app.use(bodyParser.urlencoded({ extended: false }))
    app.use(session({
        secret: 'keyboard cat',
        resave: false,
        saveUninitialized: false,
        cookie: {maxAge: 31556952000},
    }));
    app.use(express.json());
    app.use(passport.initialize());
    app.use(passport.session());
    app.use(express.static('public'));
    app.use('/assets', express.static(__dirname + '/public/assets'))
    app.set('views', `${__dirname}/views`);
    app.set('view engine', 'ejs');
    global.logoURL = client.user.avatarURL({ dynamic: true });

    // Bind backend helpers (con/client-aware where needed)
    const getUser = backend.getUser;
    const parseTags = backend.parseTags;
    const encodeTags = backend.encodeTags;
    const parseBumpingUsers = backend.parseBumpingUsers;
    const canBump = backend.canBump;
    const userManageableGuilds = backend.userManageableGuilds;
    const decorateListing = backend.decorateListing;
    const queryAsync = (sql, params) => backend.queryAsync(con, sql, params);
    const isStaff = (userId) => backend.isStaff(client, con, userId);
    const checkApiKey = (req) => backend.checkApiKey(client, con, req);

    // HOME
    app.get('/', async function(req, res) {
        try {
            const user = getUser(req);
            const [servers, bots, serverCount, botCount, tagRows] = await Promise.all([
                queryAsync('SELECT * FROM guilds ORDER BY featured DESC, sponsored DESC, bumps DESC, bumpsalltime DESC LIMIT 12'),
                queryAsync('SELECT * FROM bots ORDER BY featured DESC, sponsored DESC, bumps DESC, bumpsalltime DESC LIMIT 12'),
                queryAsync('SELECT COUNT(*) AS c FROM guilds'),
                queryAsync('SELECT COUNT(*) AS c FROM bots'),
                queryAsync('SELECT * FROM tags')
            ]);
            res.render('index.ejs', {
                config: client.config,
                user,
                featuredServers: servers.filter(s => s.featured).slice(0, 6).map(s => decorateListing(s, 'server')),
                featuredBots: bots.filter(b => b.featured).slice(0, 6).map(b => decorateListing(b, 'bot')),
                topServers: servers.map(s => decorateListing(s, 'server')),
                topBots: bots.map(b => decorateListing(b, 'bot')),
                serverCount: serverCount[0]?.c || 0,
                botCount: botCount[0]?.c || 0,
                tags: tagRows
            });
        } catch (e) {
            if (client.utils?.error) client.utils.error(client, e);
            res.render('index.ejs', {
                config: client.config, user: getUser(req),
                featuredServers: [], featuredBots: [], topServers: [], topBots: [],
                serverCount: 0, botCount: 0, tags: []
            });
        }
    });

    // SERVERS
    app.get('/servers', async function(req, res) {
        try {
            const user = getUser(req);
            const q = (req.query.q || '').trim();
            const tag = (req.query.tag || '').trim();
            const sort = req.query.sort || 'bumps';
            let order = 'bumps DESC, bumpsalltime DESC';
            if (sort === 'alltime') order = 'bumpsalltime DESC, bumps DESC';
            if (sort === 'name') order = 'guildname ASC';
            if (sort === 'newest') order = 'guildid DESC';
            let rows = await queryAsync('SELECT * FROM guilds ORDER BY featured DESC, sponsored DESC, ' + order);
            let list = rows.map(r => decorateListing(r, 'server'));
            if (q) {
                const lq = q.toLowerCase();
                list = list.filter(s =>
                    (s.name || '').toLowerCase().includes(lq) ||
                    (s.description || '').toLowerCase().includes(lq) ||
                    s.tagsList.some(t => t.toLowerCase().includes(lq))
                );
            }
            if (tag) list = list.filter(s => s.tagsList.some(t => t.toLowerCase() === tag.toLowerCase()));
            const tagRows = await queryAsync('SELECT * FROM tags');
            res.render('servers.ejs', { config: client.config, user, servers: list, tags: tagRows, q, tag, sort });
        } catch (e) {
            if (client.utils?.error) client.utils.error(client, e);
            res.render('servers.ejs', { config: client.config, user: getUser(req), servers: [], tags: [], q: '', tag: '', sort: 'bumps' });
        }
    });

    // BOTS
    app.get('/bots', async function(req, res) {
        try {
            const user = getUser(req);
            const q = (req.query.q || '').trim();
            const tag = (req.query.tag || '').trim();
            const sort = req.query.sort || 'bumps';
            let order = 'bumps DESC, bumpsalltime DESC';
            if (sort === 'alltime') order = 'bumpsalltime DESC, bumps DESC';
            if (sort === 'name') order = 'botname ASC';
            if (sort === 'newest') order = 'botid DESC';
            let rows = await queryAsync('SELECT * FROM bots ORDER BY featured DESC, sponsored DESC, ' + order);
            let list = rows.map(r => decorateListing(r, 'bot'));
            if (q) {
                const lq = q.toLowerCase();
                list = list.filter(s =>
                    (s.name || '').toLowerCase().includes(lq) ||
                    (s.description || '').toLowerCase().includes(lq) ||
                    s.tagsList.some(t => t.toLowerCase().includes(lq))
                );
            }
            if (tag) list = list.filter(s => s.tagsList.some(t => t.toLowerCase() === tag.toLowerCase()));
            const tagRows = await queryAsync('SELECT * FROM tags');
            res.render('bots.ejs', { config: client.config, user, bots: list, tags: tagRows, q, tag, sort });
        } catch (e) {
            if (client.utils?.error) client.utils.error(client, e);
            res.render('bots.ejs', { config: client.config, user: getUser(req), bots: [], tags: [], q: '', tag: '', sort: 'bumps' });
        }
    });

    // SINGLE SERVER
    app.get('/server/:id', async function(req, res) {
        try {
            const user = getUser(req);
            const id = await client.utils.sanitize(req.params.id);
            const rows = await queryAsync('SELECT * FROM guilds WHERE guildid = ?', [id]);
            if (!rows[0]) return res.status(404).render('404.ejs', { config: client.config });
            const server = decorateListing(rows[0], 'server');
            const staff = user ? await isStaff(user.id) : false;
            const isOwner = user && (server.owner === user.id || userManageableGuilds(user).some(g => g.id === id));
            res.render('server.ejs', { config: client.config, user, server, isOwner, isStaff: staff, query: req.query });
        } catch (e) {
            if (client.utils?.error) client.utils.error(client, e);
            res.status(404).render('404.ejs', { config: client.config });
        }
    });

    // SINGLE BOT
    app.get('/bot/:id', async function(req, res) {
        try {
            const user = getUser(req);
            const id = await client.utils.sanitize(req.params.id);
            const rows = await queryAsync('SELECT * FROM bots WHERE botid = ?', [id]);
            if (!rows[0]) return res.status(404).render('404.ejs', { config: client.config });
            const bot = decorateListing(rows[0], 'bot');
            const staff = user ? await isStaff(user.id) : false;
            const isOwner = user && bot.owner === user.id;
            res.render('bot.ejs', { config: client.config, user, bot, isOwner, isStaff: staff, query: req.query });
        } catch (e) {
            if (client.utils?.error) client.utils.error(client, e);
            res.status(404).render('404.ejs', { config: client.config });
        }
    });

    // SEARCH
    app.get('/search', async function(req, res) {
        try {
            const user = getUser(req);
            const q = (req.query.q || '').trim();
            let servers = [], bots = [];
            if (q) {
                const allS = await queryAsync('SELECT * FROM guilds');
                const allB = await queryAsync('SELECT * FROM bots');
                const lq = q.toLowerCase();
                servers = allS.map(r => decorateListing(r, 'server')).filter(s =>
                    (s.name || '').toLowerCase().includes(lq) ||
                    (s.description || '').toLowerCase().includes(lq) ||
                    s.tagsList.some(t => t.toLowerCase().includes(lq)) ||
                    (s.id || '').includes(q)
                );
                bots = allB.map(r => decorateListing(r, 'bot')).filter(s =>
                    (s.name || '').toLowerCase().includes(lq) ||
                    (s.description || '').toLowerCase().includes(lq) ||
                    s.tagsList.some(t => t.toLowerCase().includes(lq)) ||
                    (s.id || '').includes(q)
                );
            }
            res.render('search.ejs', { config: client.config, user, q, servers, bots });
        } catch (e) {
            if (client.utils?.error) client.utils.error(client, e);
            res.render('search.ejs', { config: client.config, user: getUser(req), q: '', servers: [], bots: [] });
        }
    });

    // ADD HUB
    app.get('/add', backend.checkAuth, async function(req, res) {
        res.render('add.ejs', { config: client.config, user: getUser(req) });
    });

    // ADD SERVER
    app.get('/add/server', backend.checkAuth, async function(req, res) {
        const user = getUser(req);
        const manageable = userManageableGuilds(user);
        const existing = await queryAsync('SELECT guildid FROM guilds');
        const existingIds = new Set(existing.map(r => r.guildid));
        const available = manageable.filter(g => !existingIds.has(g.id));
        const tagRows = await queryAsync('SELECT * FROM tags');
        res.render('add-server.ejs', { config: client.config, user, available, tags: tagRows, error: null });
    });

    app.post('/add/server', backend.checkAuth, async function(req, res) {
        const user = getUser(req);
        const manageable = userManageableGuilds(user);
        const existing = await queryAsync('SELECT guildid FROM guilds');
        const existingIds = new Set(existing.map(r => r.guildid));
        const available = manageable.filter(g => !existingIds.has(g.id));
        const tagRows = await queryAsync('SELECT * FROM tags');
        try {
            let guildid = await client.utils.sanitize(String(req.body.guildid || ''));
            let description = await client.utils.sanitize(String(req.body.description || ''), true);
            let inviteurl = await client.utils.sanitize(String(req.body.inviteurl || ''));
            let website = await client.utils.sanitize(String(req.body.website || ''));
            let tagsInput = String(req.body.tags || '');
            let tagList = tagsInput.split(',').map(t => t.trim()).filter(Boolean).slice(0, 8);

            if (!guildid) return res.render('add-server.ejs', { config: client.config, user, available, tags: tagRows, error: 'Please select a server.' });
            if (existingIds.has(guildid)) return res.render('add-server.ejs', { config: client.config, user, available, tags: tagRows, error: 'This server is already listed.' });
            const guild = manageable.find(g => g.id === guildid);
            if (!guild) return res.render('add-server.ejs', { config: client.config, user, available, tags: tagRows, error: 'You do not have permission to list this server.' });
            if (!description || description.length < 10) return res.render('add-server.ejs', { config: client.config, user, available, tags: tagRows, error: 'Description must be at least 10 characters.' });
            if (!inviteurl || !inviteurl.includes('discord')) return res.render('add-server.ejs', { config: client.config, user, available, tags: tagRows, error: 'Please provide a valid Discord invite URL.' });

            const preview = guild.icon ? 'https://cdn.discordapp.com/icons/' + guild.id + '/' + guild.icon + '.png?size=128' : '';
            const tagsEncoded = encodeTags(user.id, tagList);
            await queryAsync(
                'INSERT INTO guilds (guildid, guildname, guildpreview, description, inviteurl, bumps, bumpsalltime, bumpingusers, sponsored, featured, website, tags) VALUES (?, ?, ?, ?, ?, 0, 0, ?, false, false, ?, ?)',
                [guildid, guild.name, preview, description, inviteurl, '[]', website, tagsEncoded]
            );
            return res.redirect('/server/' + guildid);
        } catch (e) {
            if (client.utils?.error) client.utils.error(client, e);
            return res.render('add-server.ejs', { config: client.config, user, available, tags: tagRows, error: 'Failed to add server. Please try again.' });
        }
    });

    // ADD BOT
    app.get('/add/bot', backend.checkAuth, async function(req, res) {
        const user = getUser(req);
        const tagRows = await queryAsync('SELECT * FROM tags');
        res.render('add-bot.ejs', { config: client.config, user, tags: tagRows, error: null });
    });

    app.post('/add/bot', backend.checkAuth, async function(req, res) {
        const user = getUser(req);
        const tagRows = await queryAsync('SELECT * FROM tags');
        try {
            let botid = await client.utils.sanitize(String(req.body.botid || '').trim());
            let botname = await client.utils.sanitize(String(req.body.botname || '').trim());
            let description = await client.utils.sanitize(String(req.body.description || ''), true);
            let inviteurl = await client.utils.sanitize(String(req.body.inviteurl || ''));
            let website = await client.utils.sanitize(String(req.body.website || ''));
            let botpreview = await client.utils.sanitize(String(req.body.botpreview || ''));
            let tagsInput = String(req.body.tags || '');
            let tagList = tagsInput.split(',').map(t => t.trim()).filter(Boolean).slice(0, 8);

            if (!botid || !/^\d{15,20}$/.test(botid)) return res.render('add-bot.ejs', { config: client.config, user, tags: tagRows, error: 'Please provide a valid bot application ID.' });
            const existing = await queryAsync('SELECT botid FROM bots WHERE botid = ?', [botid]);
            if (existing[0]) return res.render('add-bot.ejs', { config: client.config, user, tags: tagRows, error: 'This bot is already listed.' });
            if (!botname || botname.length < 2) return res.render('add-bot.ejs', { config: client.config, user, tags: tagRows, error: 'Please provide a bot name.' });
            if (!description || description.length < 10) return res.render('add-bot.ejs', { config: client.config, user, tags: tagRows, error: 'Description must be at least 10 characters.' });
            if (!inviteurl) return res.render('add-bot.ejs', { config: client.config, user, tags: tagRows, error: 'Please provide a bot invite URL.' });

            const tagsEncoded = encodeTags(user.id, tagList);
            await queryAsync(
                'INSERT INTO bots (botid, sponsored, featured, botname, botpreview, bumps, bumpsalltime, bumpingusers, description, inviteurl, website, tags) VALUES (?, false, false, ?, ?, 0, 0, ?, ?, ?, ?, ?)',
                [botid, botname, botpreview, '[]', description, inviteurl, website, tagsEncoded]
            );
            return res.redirect('/bot/' + botid);
        } catch (e) {
            if (client.utils?.error) client.utils.error(client, e);
            return res.render('add-bot.ejs', { config: client.config, user, tags: tagRows, error: 'Failed to add bot. Please try again.' });
        }
    });

    // EDIT SERVER
    app.get('/edit/server/:id', backend.checkAuth, async function(req, res) {
        const user = getUser(req);
        const id = await client.utils.sanitize(req.params.id);
        const rows = await queryAsync('SELECT * FROM guilds WHERE guildid = ?', [id]);
        if (!rows[0]) return res.status(404).render('404.ejs', { config: client.config });
        const server = decorateListing(rows[0], 'server');
        const staff = await isStaff(user.id);
        const isOwner = server.owner === user.id || userManageableGuilds(user).some(g => g.id === id);
        if (!isOwner && !staff) return res.render('403.ejs', { config: client.config, error: 'You do not have permission to edit this server.' });
        const tagRows = await queryAsync('SELECT * FROM tags');
        res.render('edit-server.ejs', { config: client.config, user, server, tags: tagRows, error: null, isStaff: staff });
    });

    app.post('/edit/server/:id', backend.checkAuth, async function(req, res) {
        const user = getUser(req);
        const id = await client.utils.sanitize(req.params.id);
        const rows = await queryAsync('SELECT * FROM guilds WHERE guildid = ?', [id]);
        if (!rows[0]) return res.status(404).render('404.ejs', { config: client.config });
        const server = decorateListing(rows[0], 'server');
        const staff = await isStaff(user.id);
        const isOwner = server.owner === user.id || userManageableGuilds(user).some(g => g.id === id);
        if (!isOwner && !staff) return res.render('403.ejs', { config: client.config, error: 'You do not have permission to edit this server.' });
        const tagRows = await queryAsync('SELECT * FROM tags');
        try {
            let description = await client.utils.sanitize(String(req.body.description || ''), true);
            let inviteurl = await client.utils.sanitize(String(req.body.inviteurl || ''));
            let website = await client.utils.sanitize(String(req.body.website || ''));
            let guildname = await client.utils.sanitize(String(req.body.guildname || server.name));
            let tagsInput = String(req.body.tags || '');
            let tagList = tagsInput.split(',').map(t => t.trim()).filter(Boolean).slice(0, 8);
            const ownerId = server.owner || user.id;
            const tagsEncoded = encodeTags(ownerId, tagList);
            let featured = server.featured;
            let sponsored = server.sponsored;
            if (staff) {
                featured = req.body.featured === 'on' || req.body.featured === 'true';
                sponsored = req.body.sponsored === 'on' || req.body.sponsored === 'true';
            }
            await queryAsync(
                'UPDATE guilds SET guildname=?, description=?, inviteurl=?, website=?, tags=?, featured=?, sponsored=? WHERE guildid=?',
                [guildname, description, inviteurl, website, tagsEncoded, featured, sponsored, id]
            );
            return res.redirect('/server/' + id);
        } catch (e) {
            if (client.utils?.error) client.utils.error(client, e);
            return res.render('edit-server.ejs', { config: client.config, user, server, tags: tagRows, error: 'Failed to update server.', isStaff: staff });
        }
    });

    // EDIT BOT
    app.get('/edit/bot/:id', backend.checkAuth, async function(req, res) {
        const user = getUser(req);
        const id = await client.utils.sanitize(req.params.id);
        const rows = await queryAsync('SELECT * FROM bots WHERE botid = ?', [id]);
        if (!rows[0]) return res.status(404).render('404.ejs', { config: client.config });
        const bot = decorateListing(rows[0], 'bot');
        const staff = await isStaff(user.id);
        if (bot.owner !== user.id && !staff) return res.render('403.ejs', { config: client.config, error: 'You do not have permission to edit this bot.' });
        const tagRows = await queryAsync('SELECT * FROM tags');
        res.render('edit-bot.ejs', { config: client.config, user, bot, tags: tagRows, error: null, isStaff: staff });
    });

    app.post('/edit/bot/:id', backend.checkAuth, async function(req, res) {
        const user = getUser(req);
        const id = await client.utils.sanitize(req.params.id);
        const rows = await queryAsync('SELECT * FROM bots WHERE botid = ?', [id]);
        if (!rows[0]) return res.status(404).render('404.ejs', { config: client.config });
        const bot = decorateListing(rows[0], 'bot');
        const staff = await isStaff(user.id);
        if (bot.owner !== user.id && !staff) return res.render('403.ejs', { config: client.config, error: 'You do not have permission to edit this bot.' });
        const tagRows = await queryAsync('SELECT * FROM tags');
        try {
            let botname = await client.utils.sanitize(String(req.body.botname || bot.name));
            let description = await client.utils.sanitize(String(req.body.description || ''), true);
            let inviteurl = await client.utils.sanitize(String(req.body.inviteurl || ''));
            let website = await client.utils.sanitize(String(req.body.website || ''));
            let botpreview = await client.utils.sanitize(String(req.body.botpreview || bot.botpreview || ''));
            let tagsInput = String(req.body.tags || '');
            let tagList = tagsInput.split(',').map(t => t.trim()).filter(Boolean).slice(0, 8);
            const ownerId = bot.owner || user.id;
            const tagsEncoded = encodeTags(ownerId, tagList);
            let featured = bot.featured;
            let sponsored = bot.sponsored;
            if (staff) {
                featured = req.body.featured === 'on' || req.body.featured === 'true';
                sponsored = req.body.sponsored === 'on' || req.body.sponsored === 'true';
            }
            await queryAsync(
                'UPDATE bots SET botname=?, description=?, inviteurl=?, website=?, botpreview=?, tags=?, featured=?, sponsored=? WHERE botid=?',
                [botname, description, inviteurl, website, botpreview, tagsEncoded, featured, sponsored, id]
            );
            return res.redirect('/bot/' + id);
        } catch (e) {
            if (client.utils?.error) client.utils.error(client, e);
            return res.render('edit-bot.ejs', { config: client.config, user, bot, tags: tagRows, error: 'Failed to update bot.', isStaff: staff });
        }
    });

    // DELETE
    app.post('/delete/server/:id', backend.checkAuth, async function(req, res) {
        const user = getUser(req);
        const id = await client.utils.sanitize(req.params.id);
        const rows = await queryAsync('SELECT * FROM guilds WHERE guildid = ?', [id]);
        if (!rows[0]) return res.redirect('/account');
        const server = decorateListing(rows[0], 'server');
        const staff = await isStaff(user.id);
        const isOwner = server.owner === user.id || userManageableGuilds(user).some(g => g.id === id);
        if (!isOwner && !staff) return res.render('403.ejs', { config: client.config, error: 'You cannot delete this server.' });
        await queryAsync('DELETE FROM guilds WHERE guildid = ?', [id]);
        res.redirect('/account');
    });

    app.post('/delete/bot/:id', backend.checkAuth, async function(req, res) {
        const user = getUser(req);
        const id = await client.utils.sanitize(req.params.id);
        const rows = await queryAsync('SELECT * FROM bots WHERE botid = ?', [id]);
        if (!rows[0]) return res.redirect('/account');
        const bot = decorateListing(rows[0], 'bot');
        const staff = await isStaff(user.id);
        if (bot.owner !== user.id && !staff) return res.render('403.ejs', { config: client.config, error: 'You cannot delete this bot.' });
        await queryAsync('DELETE FROM bots WHERE botid = ?', [id]);
        res.redirect('/account');
    });

    // BUMP

    app.post('/bump/server/:id', backend.checkAuth, async function(req, res) {
        try {
            const user = getUser(req);
            const id = await client.utils.sanitize(req.params.id);
            const rows = await queryAsync('SELECT * FROM guilds WHERE guildid = ?', [id]);
            if (!rows[0]) return res.redirect('/servers');

            if (!backend.canUserBump(rows[0].bumpingusers, user.id)) {
                return res.redirect('/server/' + id + '?err=cooldown');
            }

            const now = Date.now();
            let bumpingUsers = backend.parseBumpingUsers(rows[0].bumpingusers);
            bumpingUsers.push({ id: user.id, lastbumped: now });

            await queryAsync(
                'UPDATE guilds SET bumps = bumps + 1, bumpsalltime = bumpsalltime + 1, bumpingusers = ? WHERE guildid = ?',
                [JSON.stringify(bumpingUsers), id]
            );
            return res.redirect('/server/' + id + '?bumped=1');
        } catch (e) {
            if (client.utils?.error) client.utils.error(client, e);
            return res.redirect('/servers');
        }
    });

    app.post('/bump/bot/:id', backend.checkAuth, async function(req, res) {
        try {
            const user = getUser(req);
            const id = await client.utils.sanitize(req.params.id);
            const rows = await queryAsync('SELECT * FROM bots WHERE botid = ?', [id]);
            if (!rows[0]) return res.redirect('/bots');

            if (!backend.canUserBump(rows[0].bumpingusers, user.id)) {
                return res.redirect('/bot/' + id + '?err=cooldown');
            }

            const now = Date.now();
            let bumpingUsers = backend.parseBumpingUsers(rows[0].bumpingusers);
            bumpingUsers.push({ id: user.id, lastbumped: now });

            await queryAsync(
                'UPDATE bots SET bumps = bumps + 1, bumpsalltime = bumpsalltime + 1, bumpingusers = ? WHERE botid = ?',
                [JSON.stringify(bumpingUsers), id]
            );
            return res.redirect('/bot/' + id + '?bumped=1');
        } catch (e) {
            if (client.utils?.error) client.utils.error(client, e);
            return res.redirect('/bots');
        }
    });

    // app.post('/bump/server/:id', backend.checkAuth, async function(req, res) {
    //     try {
    //         const user = getUser(req);
    //         const id = await client.utils.sanitize(req.params.id);
    //         const rows = await queryAsync('SELECT * FROM guilds WHERE guildid = ?', [id]);
    //         if (!rows[0]) return res.redirect('/servers');
    //         if (!canBump(rows[0].bumpingusers, 3600000)) return res.redirect('/server/' + id + '?err=cooldown');
    //         const now = Date.now();
    //         let bumpingUsers = parseBumpingUsers(rows[0].bumpingusers);
    //         bumpingUsers.push({ id: user.id, lastbumped: now });
    //         await queryAsync('UPDATE guilds SET bumps = bumps + 1, bumpsalltime = bumpsalltime + 1, bumpingusers = ? WHERE guildid = ?', [JSON.stringify(bumpingUsers), id]);
    //         return res.redirect('/server/' + id + '?bumped=1');
    //     } catch (e) {
    //         if (client.utils?.error) client.utils.error(client, e);
    //         return res.redirect('/servers');
    //     }
    // });

    // app.post('/bump/bot/:id', backend.checkAuth, async function(req, res) {
    //     try {
    //         const user = getUser(req);
    //         const id = await client.utils.sanitize(req.params.id);
    //         const rows = await queryAsync('SELECT * FROM bots WHERE botid = ?', [id]);
    //         if (!rows[0]) return res.redirect('/bots');
    //         if (!canBump(rows[0].bumpingusers, 3600000)) return res.redirect('/bot/' + id + '?err=cooldown');
    //         const now = Date.now();
    //         let bumpingUsers = parseBumpingUsers(rows[0].bumpingusers);
    //         bumpingUsers.push({ id: user.id, lastbumped: now });
    //         await queryAsync('UPDATE bots SET bumps = bumps + 1, bumpsalltime = bumpsalltime + 1, bumpingusers = ? WHERE botid = ?', [JSON.stringify(bumpingUsers), id]);
    //         return res.redirect('/bot/' + id + '?bumped=1');
    //     } catch (e) {
    //         if (client.utils?.error) client.utils.error(client, e);
    //         return res.redirect('/bots');
    //     }
    // });

    // ACCOUNT
    app.get('/account', backend.checkAuth, async function(req, res) {
        try {
            const user = getUser(req);
            const staff = await isStaff(user.id);
            const allServers = await queryAsync('SELECT * FROM guilds');
            const allBots = await queryAsync('SELECT * FROM bots');
            const myGuildIds = new Set(userManageableGuilds(user).map(g => g.id));
            const myServers = allServers.map(r => decorateListing(r, 'server')).filter(s => s.owner === user.id || myGuildIds.has(s.id));
            const myBots = allBots.map(r => decorateListing(r, 'bot')).filter(b => b.owner === user.id);
            const apikeys = await queryAsync('SELECT * FROM apikeys WHERE userid = ?', [user.id]);
            res.render('account.ejs', { config: client.config, user, isStaff: staff, myServers, myBots, apikeys });
        } catch (e) {
            if (client.utils?.error) client.utils.error(client, e);
            res.render('account.ejs', { config: client.config, user: getUser(req), isStaff: false, myServers: [], myBots: [], apikeys: [] });
        }
    });

    app.get('/apikeys', backend.checkAuth, async function(req, res) {
        await con.query('SELECT * FROM apikeys WHERE userid="' + req.session.passport.user.id + '"', async (err, row) => {
            if (err) throw err;
            if (!row[0]) return res.render('403.ejs', { config: client.config, error: "You currently have no API keys. Please contact support to have one created." });
            res.render('apikeys.ejs', { config: client.config, user: getUser(req), apikeys: row || [] });
        });
    });

    // STAFF
    app.get('/staff', backend.checkAuth, async function(req, res) {
        const user = getUser(req);
        if (!(await isStaff(user.id))) return res.render('403.ejs', { config: client.config, error: "You are not a member of the staff team." });
        try {
            const [bans, apikeys, servers, bots, tags] = await Promise.all([
                queryAsync('SELECT * FROM blacklisted'),
                queryAsync('SELECT * FROM apikeys'),
                queryAsync('SELECT * FROM guilds ORDER BY bumpsalltime DESC LIMIT 50'),
                queryAsync('SELECT * FROM bots ORDER BY bumpsalltime DESC LIMIT 50'),
                queryAsync('SELECT * FROM tags')
            ]);
            res.render('staff.ejs', {
                currentUserId: user.id, config: client.config, user,
                bans: bans || [], apikeys: apikeys || [],
                servers: servers.map(s => decorateListing(s, 'server')),
                bots: bots.map(b => decorateListing(b, 'bot')),
                tags: tags || []
            });
        } catch (e) {
            if (client.utils?.error) client.utils.error(client, e);
            res.render('403.ejs', { config: client.config, error: 'Staff panel error.' });
        }
    });

    app.get('/backend/apikeys/remove/:apikey', backend.checkAuth, async function(req, res) {
        if (!req.params.apikey) return res.redirect('/staff');
        req.params.apikey = await client.utils.sanitize(req.params.apikey);
        if (!(await isStaff(req.session.passport.user.id))) return res.render('403.ejs', { config: client.config, error: "You are not a member of the staff team." });
        await con.query('DELETE FROM apikeys WHERE apikey="' + req.params.apikey + '"', function(err) { if (err) throw err; });
        res.redirect('/staff');
    });

    app.post('/backend/create/apikey', backend.checkAuth, async function(req, res) {
        if (!req.body.userid) return res.redirect('/staff');
        req.body.userid = await client.utils.sanitize(req.body.userid);
        if (!(await isStaff(req.session.passport.user.id))) return res.render('403.ejs', { config: client.config, error: "You are not a member of the staff team." });
        let newApiKey = await client.utils.random(36);
        await con.query("INSERT INTO apikeys (apikey, userid, recentuses) VALUES ('" + newApiKey + "', '" + req.body.userid + "', 0)", function(err) { if (err) throw err; });
        res.redirect('/staff');
    });

    app.post('/backend/staff/feature/:type/:id', backend.checkAuth, async function(req, res) {
        const user = getUser(req);
        if (!(await isStaff(user.id))) return res.redirect('/');
        const type = req.params.type;
        const id = await client.utils.sanitize(req.params.id);
        if (type === 'server') {
            const rows = await queryAsync('SELECT featured FROM guilds WHERE guildid = ?', [id]);
            if (rows[0]) await queryAsync('UPDATE guilds SET featured = ? WHERE guildid = ?', [!rows[0].featured, id]);
        } else if (type === 'bot') {
            const rows = await queryAsync('SELECT featured FROM bots WHERE botid = ?', [id]);
            if (rows[0]) await queryAsync('UPDATE bots SET featured = ? WHERE botid = ?', [!rows[0].featured, id]);
        }
        res.redirect('/staff');
    });

    app.post('/backend/staff/sponsor/:type/:id', backend.checkAuth, async function(req, res) {
        const user = getUser(req);
        if (!(await isStaff(user.id))) return res.redirect('/');
        const type = req.params.type;
        const id = await client.utils.sanitize(req.params.id);
        if (type === 'server') {
            const rows = await queryAsync('SELECT sponsored FROM guilds WHERE guildid = ?', [id]);
            if (rows[0]) await queryAsync('UPDATE guilds SET sponsored = ? WHERE guildid = ?', [!rows[0].sponsored, id]);
        } else if (type === 'bot') {
            const rows = await queryAsync('SELECT sponsored FROM bots WHERE botid = ?', [id]);
            if (rows[0]) await queryAsync('UPDATE bots SET sponsored = ? WHERE botid = ?', [!rows[0].sponsored, id]);
        }
        res.redirect('/staff');
    });

    app.post('/backend/staff/delete/:type/:id', backend.checkAuth, async function(req, res) {
        const user = getUser(req);
        if (!(await isStaff(user.id))) return res.redirect('/');
        const type = req.params.type;
        const id = await client.utils.sanitize(req.params.id);
        if (type === 'server') await queryAsync('DELETE FROM guilds WHERE guildid = ?', [id]);
        else if (type === 'bot') await queryAsync('DELETE FROM bots WHERE botid = ?', [id]);
        res.redirect('/staff');
    });

    app.post('/backend/staff/blacklist', backend.checkAuth, async function(req, res) {
        const user = getUser(req);
        if (!(await isStaff(user.id))) return res.redirect('/');
        try {
            const uniqueid = await client.utils.sanitize(String(req.body.uniqueid || ''));
            const type = parseInt(req.body.type) || 1;
            const name = await client.utils.sanitize(String(req.body.name || ''));
            const reason = await client.utils.sanitize(String(req.body.reason || ''));
            const logourl = await client.utils.sanitize(String(req.body.logourl || ''));
            const evidenceurl = await client.utils.sanitize(String(req.body.evidenceurl || ''));
            if (uniqueid) await queryAsync('INSERT INTO blacklisted (uniqueid, type, name, reason, logourl, evidenceurl) VALUES (?, ?, ?, ?, ?, ?)', [uniqueid, type, name, reason, logourl, evidenceurl]);
        } catch (e) { if (client.utils?.error) client.utils.error(client, e); }
        res.redirect('/staff');
    });

    app.post('/backend/staff/tag', backend.checkAuth, async function(req, res) {
        const user = getUser(req);
        if (!(await isStaff(user.id))) return res.redirect('/');
        try {
            const name = await client.utils.sanitize(String(req.body.name || '').trim());
            const icon = await client.utils.sanitize(String(req.body.icon || 'fa-tag'));
            if (name) {
                const uniqueid = await client.utils.random(12);
                await queryAsync('INSERT INTO tags (uniqueid, name, icon) VALUES (?, ?, ?)', [uniqueid, name, icon]);
            }
        } catch (e) { if (client.utils?.error) client.utils.error(client, e); }
        res.redirect('/staff');
    });

    app.get('/backend/staff/tag/remove/:id', backend.checkAuth, async function(req, res) {
        const user = getUser(req);
        if (!(await isStaff(user.id))) return res.redirect('/');
        const id = await client.utils.sanitize(req.params.id);
        await queryAsync('DELETE FROM tags WHERE uniqueid = ?', [id]);
        res.redirect('/staff');
    });

    // API
    app.get('/api', async function(req, res) {
        res.render('api.ejs', { config: client.config, user: getUser(req) });
    });

    app.get('/api/servers', async function(req, res) {
        let continueAPI = await checkApiKey(req);
        if (continueAPI.denied) return res.type('json').send(JSON.stringify(continueAPI, null, 4) + '\n');
        const rows = await queryAsync('SELECT * FROM guilds ORDER BY bumps DESC');
        res.type('json').send(JSON.stringify({ denied: false, servers: rows.map(r => decorateListing(r, 'server')) }, null, 4) + '\n');
    });

    app.get('/api/bots', async function(req, res) {
        let continueAPI = await checkApiKey(req);
        if (continueAPI.denied) return res.type('json').send(JSON.stringify(continueAPI, null, 4) + '\n');
        const rows = await queryAsync('SELECT * FROM bots ORDER BY bumps DESC');
        res.type('json').send(JSON.stringify({ denied: false, bots: rows.map(r => decorateListing(r, 'bot')) }, null, 4) + '\n');
    });

    app.get('/api/server/:id', async function(req, res) {
        let continueAPI = await checkApiKey(req);
        if (continueAPI.denied) return res.type('json').send(JSON.stringify(continueAPI, null, 4) + '\n');
        const id = await client.utils.sanitize(req.params.id);
        const rows = await queryAsync('SELECT * FROM guilds WHERE guildid = ?', [id]);
        if (!rows[0]) return res.type('json').send(JSON.stringify({ denied: false, server: null }, null, 4) + '\n');
        res.type('json').send(JSON.stringify({ denied: false, server: decorateListing(rows[0], 'server') }, null, 4) + '\n');
    });

    app.get('/api/bot/:id', async function(req, res) {
        let continueAPI = await checkApiKey(req);
        if (continueAPI.denied) return res.type('json').send(JSON.stringify(continueAPI, null, 4) + '\n');
        const id = await client.utils.sanitize(req.params.id);
        const rows = await queryAsync('SELECT * FROM bots WHERE botid = ?', [id]);
        if (!rows[0]) return res.type('json').send(JSON.stringify({ denied: false, bot: null }, null, 4) + '\n');
        res.type('json').send(JSON.stringify({ denied: false, bot: decorateListing(rows[0], 'bot') }, null, 4) + '\n');
    });

    // AUTH
    app.get('/auth/discord', passport.authenticate('discord'));
    app.get('/auth/discord/callback', passport.authenticate('discord', { failureRedirect: '/' }), async function(req, res) {
        req.session?.loginRef ? res.redirect(req.session.loginRef) : res.redirect('/');
        delete req.session?.loginRef
    });

    app.get('/logout', function(req, res, next) {
        req.logout(function(err) {
            if (err) return next(err);
            if (req.session) {
                req.session.destroy(function() {
                    res.clearCookie('connect.sid');
                    res.redirect('/');
                });
            } else {
                res.redirect('/');
            }
        });
    });

    client.config.website.redirects.forEach(element => {
        app.get('/' + element.name, (req, res) => { res.redirect(element.link); });
    });

    app.get('*', function(req, res) {
        res.render('404.ejs', { config: client.config });
    });

};
