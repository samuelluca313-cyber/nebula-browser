/**
 * Nebula Browser & OS — Standalone Node.js Web Proxy & Host Server
 * ---------------------------------------------------------------
 * Serves the Nebula frontend (`public/index.html`) and provides a
 * server-side reverse proxy (`/proxy?url=...`) that strips X-Frame-Options
 * and Content-Security-Policy headers so websites load inside your tabs.
 */

const express = require('express');
const axios = require('axios');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Serve static files from the ./public folder (put nebula_os.html there as index.html)
app.use(express.static(path.join(__dirname, 'public')));

// Health check endpoint so Nebula OS automatically detects the local Node server
app.get('/api/nebula-status', (req, res) => {
  res.json({ status: 'online', engine: 'nebula-node-proxy', version: '1.0.0' });
});

// Full Server-Side Reverse Proxy Endpoint
app.get('/proxy', async (req, res) => {
  const targetUrl = req.query.url;
  if (!targetUrl) {
    return res.status(400).send('Missing ?url= query parameter');
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(targetUrl);
    if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
      return res.status(400).send('Only http and https protocols are supported.');
    }
  } catch (err) {
    return res.status(400).send('Invalid URL provided.');
  }

  try {
    const response = await axios.get(parsedUrl.href, {
      timeout: 12000,
      maxRedirects: 5,
      responseType: 'arraybuffer',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept:
          'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        Referer: parsedUrl.origin + '/'
      },
      validateStatus: () => true
    });

    const contentType = response.headers['content-type'] || 'text/html; charset=utf-8';

    // Strip headers that prevent sites from loading inside Nebula Browser tabs
    res.removeHeader('X-Frame-Options');
    res.removeHeader('Content-Security-Policy');
    res.removeHeader('Content-Security-Policy-Report-Only');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Content-Type', contentType);

    if (contentType.includes('text/html')) {
      const html = Buffer.from(response.data).toString('utf-8');
      return res.status(response.status).send(html);
    }

    return res.status(response.status).send(Buffer.from(response.data));
  } catch (err) {
    return res.status(502).send(`
      <html>
        <body style="background:#090d16;color:#f8fafc;font-family:sans-serif;padding:2rem;">
          <h2>Nebula Node Proxy Error</h2>
          <p>Could not reach <strong>${parsedUrl.href}</strong>: ${err.message}</p>
        </body>
      </html>
    `);
  }
});

app.listen(PORT, () => {
  console.log(`\n🚀 Nebula Browser & OS is running at: http://localhost:${PORT}\n`);
});
