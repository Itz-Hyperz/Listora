exports.run = async function(client, con, interaction, data) {

    interaction.deferReply({ ephemeral: true }).catch(e => {});

    con.query(`SELECT * FROM guilds WHERE guildid="${interaction.guild.id}"`, async function(err, row) {
        if(err) throw err;
        if(!row[0]) return interaction.editReply({ content: `This guild is not yet listed on the directory. Please add it here: https://listora.boss.software/add/server` })
        let now = Date.now();
        let diffMs = now - Number(row[0].lastbumped); // difference in milliseconds
        // if less than an hour ago
        if(diffMs < 60 * 60 * 1000) return interaction.editReply({ content: `This server has already been bumped recently. Please wait 1 hour since the last bump to do it again.\n**Last Bumped:**<t:${row[0].lastbumped}:R>`, ephemeral: true })
        let bumpingUsers = JSON.parse(row[0].bumpingusers) || [];
        bumpingUsers.push({ 'id': interaction.user.id, 'lastbumped': now });
        con.query(`UPDATE guilds SET bumps = bumps + 1, bumpsalltime = bumpsalltime + 1, bumpingusers = '${JSON.stringify(bumpingUsers)}'`, function(err, row) {
            if(err) throw err;
        });
        let embed = new client.discord.MessageEmbed()
        .setColor(client.config.themeColor || '#FFFFFF')
        .setTitle('Success!')
        .setTimestamp()
        try {
            embed.setImage('https://listora.boss.software/assets/banner.png')
        } catch(e) {}
        return interaction.editReply({ embeds: [embed], ephemeral: true }).catch(function(e) { if(client?.config?.debugmode) console.log(e) });
    });

}

exports.info = {
    name: 'bump',
    description: 'Bump this server to the top of the list this hour!'
}