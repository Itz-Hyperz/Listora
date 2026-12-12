exports.run = async function(client, con, interaction, data) {

    await interaction.deferReply({ ephemeral: true }).catch(e => {});

    con.query(`SELECT * FROM guilds WHERE guildid="${interaction.guild.id}"`, async function(err, row) {
        if(err) throw err;
        if(!row[0]) return interaction.editReply({ content: `This guild is not yet listed on the directory. Please add it here: https://listora.boss.software/add/server` })
        let now = Date.now();
        let bumpingUsers = JSON.parse(row[0].bumpingusers) || [];
        if(bumpingUsers.some(entry => entry.id === interaction.user.id)) {
            let match = bumpingUsers.find(entry => entry.id === interaction.user.id);
            return interaction.editReply({ content: `This server has already been bumped recently. Please wait 1 hour since the last bump to do it again.\n**Last Bumped:** <t:${Math.floor(match.lastbumped / 1000)}:R>`, ephemeral: true })
        };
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
        return interaction.editReply({ embeds: [embed] }).catch(function(e) { if(client?.config?.debugmode) console.log(e) });
    });

}

exports.info = {
    name: 'bump',
    description: 'Bump this server to the top of the list this hour!'
}
