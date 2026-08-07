const http = require('http');
const fs = require('fs');
const path = require('path');

// Load .env file
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  envContent.split('\n').forEach(line => {
    if (line.trim() && !line.startsWith('#')) {
      const [key, ...value] = line.split('=');
      if (key && value.length > 0) {
        const trimmedKey = key.trim();
        // Don't override PORT if already set in environment
        if (trimmedKey !== 'PORT' || !process.env.PORT) {
          process.env[trimmedKey] = value.join('=').trim();
        }
      }
    }
  });
}

const distPath = path.join(__dirname, 'dist', 'public');
const indexPath = path.join(distPath, 'index.html');

const mimeTypes = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
};

// Discord OAuth config
const DISCORD_CLIENT_ID = process.env.VITE_DISCORD_CLIENT_ID || process.env.DISCORD_CLIENT_ID || '1317358560669208607';
const DISCORD_CLIENT_SECRET = process.env.DISCORD_CLIENT_SECRET || '';
const DISCORD_REDIRECT_URI = process.env.VITE_DISCORD_REDIRECT_URI || process.env.DISCORD_REDIRECT_URI || 'http://localhost:12000/auth/callback';

// Parse JSON body
function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        resolve(JSON.parse(body));
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

// Exchange Discord OAuth code for token
async function exchangeDiscordCode(code) {
  const params = new URLSearchParams({
    client_id: DISCORD_CLIENT_ID,
    client_secret: DISCORD_CLIENT_SECRET,
    grant_type: 'authorization_code',
    code,
    redirect_uri: DISCORD_REDIRECT_URI,
  });

  const response = await fetch('https://discord.com/api/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString(),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Discord token exchange failed: ${error}`);
  }

  return response.json();
}

// Get Discord user info
async function getDiscordUser(accessToken) {
  const response = await fetch('https://discord.com/api/users/@me', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!response.ok) {
    throw new Error('Failed to fetch Discord user');
  }

  return response.json();
}

// Get Discord guilds
async function getDiscordGuilds(accessToken) {
  const response = await fetch('https://discord.com/api/users/@me/guilds', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!response.ok) {
    return [];
  }

  return response.json();
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = url.pathname;

  // Handle API routes
  if (pathname === '/api/auth/discord/callback' && req.method === 'POST') {
    try {
      const { code } = await parseBody(req);

      if (!code) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ message: 'No authorization code provided' }));
        return;
      }

      // Exchange code for token
      const tokenData = await exchangeDiscordCode(code);

      // Get user info
      const user = await getDiscordUser(tokenData.access_token);

      // Get guilds
      const guilds = await getDiscordGuilds(tokenData.access_token);

      // Create session
      const session = {
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          avatar: user.avatar,
          banner: user.banner,
          discordId: user.id,
          discordToken: tokenData.access_token,
          createdAt: new Date().toISOString(),
        },
        token: Buffer.from(JSON.stringify({ userId: user.id, exp: Date.now() + 7 * 24 * 60 * 60 * 1000 })).toString('base64'),
        selectedGuildId: guilds.length > 0 ? guilds[0].id : undefined,
      };

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(session));
    } catch (error) {
      console.error('Discord callback error:', error);
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ message: error.message || 'Authentication failed' }));
    }
    return;
  }

  // Handle static files
  let filePath = path.join(distPath, pathname);

  // Check if file exists
  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    const ext = path.extname(filePath).toLowerCase();
    const contentType = mimeTypes[ext] || 'application/octet-stream';

    // Cache control
    const isAsset = filePath.includes(path.sep + 'assets' + path.sep);
    res.setHeader('Cache-Control', isAsset ? 'public, max-age=31536000, immutable' : 'public, max-age=86400');

    fs.readFile(filePath, (err, data) => {
      if (err) {
        res.writeHead(500);
        res.end('Server Error');
        return;
      }
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(data);
    });
  } else {
    // SPA fallback - serve index.html
    fs.readFile(indexPath, (err, data) => {
      if (err) {
        res.writeHead(500);
        res.end('Server Error');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(data);
    });
  }
});

const PORT = process.env.PORT || 12000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
