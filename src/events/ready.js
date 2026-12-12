const { readdirSync } = require('fs');
const { join } = require('path');
const chalk = require('chalk');
const ms = require('ms');
const { MessageEmbed } = require('discord.js');
module.exports = async(client, con, ready) => {
    // Presence Settings
    setInterval(async () => {
        try {
            let presence = client.config.presence;
            await client.user.setPresence({
            activities: [
                {
                name: presence.name.replaceAll(/{users}/g, client.users.cache.size.toLocaleString()).replaceAll(/{guilds}/g, `${client.guilds.cache.size.toLocaleString()}`),
                type: presence.type,
                },
            ],
            status: presence.status,
            });
        } catch(e) {}
    }, 60000);
    resetAPIKeys()
    resetRecentBumps()
    setInterval(function() {
        resetAPIKeys()
        resetRecentBumps()
    }, 3600000) // hourly reset
    // Load Slash Commands
    const commands = readdirSync(join(__dirname, `../`, `commands/slash`));
    for (let command of commands) {
        let cmd = require(`../commands/slash/${command}`);
        if (cmd.info.name) {
            client.application?.commands.create(cmd.info).catch(e => {
                console.log(e)
            })
        } else {
            console.log(`No help name or additional info found for slash command: ${command}`);
        }
    };
    console.log(`${chalk.green('[Invite Link]')} ${chalk.white(`https://discord.com/api/oauth2/authorize?client_id=${client.user.id}&permissions=8&scope=bot%20applications.commands`)}`)

    function resetAPIKeys() {
        con.query(`UPDATE apikeys SET recentuses = 0`, function(err, row) {
            if(err) {
                console.log('API KEY RESET ERROR')
                console.log(err);
            }
        });
    };

    function resetRecentBumps() {
        con.query(`UPDATE guilds SET bumpingusers='[]', bumps=0`, function(err, row) {
            if(err) {
                console.log('GUILD BUMPS COULDNT BE RESET')
                console.log(err);
            }
        });
        con.query(`UPDATE bots SET bumpingusers='[]', bumps=0`, function(err, row) {
            if(err) {
                console.log('BOT BUMPS COULDNT BE RESET')
                console.log(err);
            }
        });
    };

};