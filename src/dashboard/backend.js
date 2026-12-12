/**
 * Dashboard backend helpers
 * Pure utilities + DB/auth helpers used by routing.js
 */

async function checkAuth(req, res, next) {
    if (req.isAuthenticated()) {
        next();
    } else {
        res.redirect('/auth/discord');
    }
}

function getUser(req) {
    return req.session?.passport?.user || null;
}

function parseTags(raw) {
    if (!raw) return { owner: null, tags: [] };
    const str = String(raw);
    let owner = null;
    let tags = [];
    if (str.startsWith('{')) {
        try {
            const parsed = JSON.parse(str);
            owner = parsed.owner || null;
            tags = Array.isArray(parsed.tags) ? parsed.tags : [];
            return { owner, tags };
        } catch (e) {}
    }
    const parts = str.split(',').map(s => s.trim()).filter(Boolean);
    parts.forEach(p => {
        if (p.toLowerCase().startsWith('owner:')) {
            owner = p.slice(6);
        } else {
            tags.push(p);
        }
    });
    return { owner, tags };
}

function encodeTags(owner, tags) {
    const list = [];
    if (owner) list.push('owner:' + owner);
    if (Array.isArray(tags)) {
        tags.forEach(t => {
            const clean = String(t).trim();
            if (clean && !clean.toLowerCase().startsWith('owner:')) list.push(clean);
        });
    }
    return list.join(',');
}

function parseBumpingUsers(raw) {
    try {
        const arr = JSON.parse(raw || '[]');
        return Array.isArray(arr) ? arr : [];
    } catch (e) {
        return [];
    }
}

/** Can this specific user bump right now? (relies on ready.js hourly wipe) */
function canUserBump(bumpingusers, userId) {
    const arr = parseBumpingUsers(bumpingusers);
    return !arr.some(u => String(u.id) === String(userId));
}

function lastBumpTime(bumpingusers) {
    const arr = parseBumpingUsers(bumpingusers);
    if (!arr.length) return 0;
    return Math.max(...arr.map(u => Number(u.lastbumped) || 0));
}

// Keep this for any UI that still uses it
function canBump(bumpingusers, cooldownMs) {
    return true; // no longer used for actual permission checks
}

function managePerm(permissions) {
    const p = typeof permissions === 'string' ? parseInt(permissions) : Number(permissions);
    if (isNaN(p)) return false;
    return (p & 0x20) === 0x20 || (p & 0x8) === 0x8;
}

function userManageableGuilds(user) {
    if (!user?.guilds) return [];
    return user.guilds.filter(g => managePerm(g.permissions));
}

function queryAsync(con, sql, params) {
    return new Promise((resolve, reject) => {
        con.query(sql, params || [], (err, rows) => {
            if (err) reject(err);
            else resolve(rows || []);
        });
    });
}

async function isStaff(client, con, userId) {
    if (!userId) return false;
    if (client.config.botOwners?.includes(userId)) return true;
    const rows = await queryAsync(con, 'SELECT * FROM staff WHERE userid = ?', [userId]);
    return rows.length > 0;
}

function decorateListing(row, type) {
    const parsed = parseTags(row.tags);
    return {
        ...row,
        type,
        owner: parsed.owner,
        tagsList: parsed.tags,
        previewUrl: row.guildpreview || row.botpreview || '',
        name: row.guildname || row.botname || 'Unknown',
        id: row.guildid || row.botid,
        canBumpNow: canBump(row.bumpingusers, 3600000)
    };
}

async function checkApiKey(client, con, req) {
    if (!req.headers.authorization) {
        return { denied: true, reason: 'no authorization header supplied in request.' };
    }
    req.headers.authorization = await client.utils.sanitize(req.headers.authorization);
    return new Promise((resolve, reject) => {
        con.query('SELECT * FROM apikeys WHERE apikey = ?', [req.headers.authorization], (err, row) => {
            if (err) return reject(err);
            if (!row[0]) {
                return resolve({
                    denied: true,
                    reason: 'authorization header found but key supplied is invalid.'
                });
            }
            if (row[0].recentuses >= client.config.website.maxApiKeyUsageHourly) {
                return resolve({
                    denied: true,
                    reason: 'supplied api key has reached its hourly limit.'
                });
            }
            con.query(
                'UPDATE apikeys SET recentuses = recentuses + 1 WHERE apikey = ?',
                [req.headers.authorization],
                (err) => {
                    if (err) return reject(err);
                    resolve({ denied: false, reason: 'valid & usage updated.' });
                }
            );
        });
    });
}

module.exports = {
    checkAuth,
    getUser,
    parseTags,
    encodeTags,
    parseBumpingUsers,
    lastBumpTime,
    canBump,
    canUserBump,
    managePerm,
    userManageableGuilds,
    queryAsync,
    isStaff,
    decorateListing,
    checkApiKey
};
