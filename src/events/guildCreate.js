module.exports = async function(client, con, guild) {
    let randomChannel = guild.systemChannel || guild.channels.cache.filter((x) => x.type === 'GUILD_TEXT').random(1)[0];
    if(randomChannel) {
        let welcomeEmbed = new client.discord.MessageEmbed()
        .setColor(client.config.themeColor || '#FFFFFF')
        .setTitle('Thanks for the Invitation!')
        .setURL(client.config.website.domain)
        .setThumbnail(client.user.avatarURL({ dynamic: true }))
        .setDescription(`If you haven't already, add your server or bot to the list below!\n\n**Add Server:** https://listora.boss.software/add/server\n**Add Bot:** https://listora.boss.software/add/bot`)
        await randomChannel.send({ embeds: [welcomeEmbed] }).catch(e => {});
    };

    if(client.config.guildLogs == "") return;
    let embed = new client.discord.MessageEmbed()
    .setColor('#041014')
    .setTitle('📥 Guild Joined!')
    .setDescription(`**○ Name:** ${guild.name}\n**○ Id:** \`${guild.id}\``)
    .setTimestamp()
    .setFooter({ text: '❤️ Listora - Hyperz#0001' })
    let channel = await client.channels.cache.get(client.config.guildLogs)
    if(channel != undefined) {
        await channel.send({ embeds: [embed] }).catch(function(e) { if(client?.config?.debugmode) console.log(e) });
    };
}
