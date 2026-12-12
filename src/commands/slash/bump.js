exports.run = async function(client, con, interaction, data) {

    await interaction.deferReply({ ephemeral: true }).catch(e => {});

    con.query(`SELECT * FROM guilds WHERE guildid="${interaction.guild.id}"`, async function(err, row) {
        if (err) throw err;
        if (!row[0]) {
            return interaction.editReply({
                content: `This guild is not yet listed on the directory. Please add it here: https://listora.boss.software/add/server`
            });
        }

        let bumpingUsers = [];
        try {
            bumpingUsers = JSON.parse(row[0].bumpingusers || '[]');
            if (!Array.isArray(bumpingUsers)) bumpingUsers = [];
        } catch (e) {
            bumpingUsers = [];
        }

        // Check if this user already bumped this hour
        const existing = bumpingUsers.find(u => String(u.id) === String(interaction.user.id));
        if (existing) {
            return interaction.editReply({
                content: `You already bumped this server this hour. Please wait until the next hour to bump again.\n**Your last bump:** <t:${Math.floor(existing.lastbumped / 1000)}:R>`,
                ephemeral: true
            });
        }

        const now = Date.now();
        bumpingUsers.push({ id: interaction.user.id, lastbumped: now });

        con.query(
            `UPDATE guilds SET bumps = bumps + 1, bumpsalltime = bumpsalltime + 1, bumpingusers = ? WHERE guildid = ?`,
            [JSON.stringify(bumpingUsers), interaction.guild.id],
            function(err) {
                if (err) throw err;
            }
        );

        let embed = new client.discord.MessageEmbed()
            .setColor(client.config.themeColor || '#FFFFFF')
            .setTitle('Success!')
            .setDescription('Server bumped!')
            .setTimestamp();

        try {
            embed.setImage('https://listora.boss.software/assets/banner.png');
        } catch (e) {}

        return interaction.editReply({ embeds: [embed] }).catch(function(e) {
            if (client?.config?.debugmode) console.log(e);
        });
    });

};

exports.info = {
    name: 'bump',
    description: 'Bump this server to the top of the list this hour!'
};
