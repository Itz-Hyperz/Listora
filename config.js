const _config = {
  // Client Settings (REQUIRED)
  token: 'YOUR_BOT_TOKEN', // The token from your Discord Dev Portal
  themeColor: '#1fc4ed', // The color of the theme for the bot (hex code)
  aboutServer: "YOUR_BOT_DESCRIPTION", // A brief description of your community (Not Required)
  date_format: 'MM-DD-YYYY HH:mm', // The date format for the bot

  // Application Settings (REQUIRED)
  cliThemeColor: 'blue', // The theme color for the main logger (blue, red, green, yellow, magenta)
  port: '3000', // The port for the bot to listen on
  debugmode: true, // Toggles the logging of errors and excess information

  // MySQL Settings (REQUIRED)
  database: {
    host: 'localhost', // The IP of your SQL Server
    user: 'root', // The username for your SQL Server
    password: '', // The password for of the user for your SQL Server
    database: 'listora', // The database designated for the bot
    charset: 'utf8mb4' // Leave this alone
  },

  website: {
    enabled: false, // Toggles the website for the bot
    domain: 'http://example.com', // The domain of your website (No trailing /)
    oauthId: 'YOUR_OAUTH_ID', // The client ID of your bot
    oauthToken: 'YOUR_OAUTH_SECRET', // The client secret of your bot

    maxApiKeyUsageHourly: 1800, // Max API Key usage within the hour (resets on restart) (30 requests a minute)
    
    siteName: "Boss Listora",
    siteSlogan: "Listora | Discovery",
    siteFooter: "Listora by Boss Software",
    siteDescription: "Boss Listora - A server & bot discovery service for Discord communities to use freely!",
    
    redirects: [
      { 
        name: 'discord',
        link: 'https://github.com/itz-hyperz'
      },
      { 
        name: 'hyperz',
        link: 'https://github.com/itz-hyperz'
      }
    ]
  },

  botOwners: ['704094587836301392', 'YOUR_USER_ID_HERE'], // The owner Ids of the bot (can add staff members)

  guildLogs: '1581082589861511369', // The ID of the channel to log guild creations/deletions

  // Slash Commands Settings
  commands: {
    ephemeral: false, // Will make most slash commands ephemeral (Recommended: false)
  },

  // Presence Settings (REQUIRED)
  presence: {
    name: '/bump | {guilds} servers',
    type: 'COMPETING',
    status: 'dnd',
  },
};

module.exports = _config;
