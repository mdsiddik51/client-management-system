export function renderApiLandingHtml({ env, db, uptimeSeconds }) {
  const dbBadgeColor = db.isConnected ? '#10B981' : '#F59E0B';
  const dbLabel = db.isConnected ? `Connected (${db.host})` : 'Disconnected / Fallback';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>ClientHub API — Backend Service</title>
  <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
  <link rel="alternate icon" href="/favicon.ico" />
  <style>
    :root {
      color-scheme: dark light;
      --bg: #181818;
      --surface: #22201F;
      --border: #3B3734;
      --text: #FAF6F1;
      --muted: #B5AFA9;
      --accent: #FF3C00;
      --accent-soft: rgba(255, 60, 0, 0.14);
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: var(--bg);
      color: var(--text);
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      line-height: 1.5;
    }
    .card {
      width: 100%;
      max-width: 720px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 32px;
      box-shadow: 0 20px 45px rgba(0, 0, 0, 0.35);
    }
    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
      padding-bottom: 20px;
      border-bottom: 1px solid var(--border);
    }
    .brand { display: flex; align-items: center; gap: 14px; }
    .brand img { width: 42px; height: 42px; border-radius: 10px; }
    .brand h1 { font-size: 20px; font-weight: 700; letter-spacing: -0.02em; }
    .brand p { font-size: 13px; color: var(--muted); }
    .pill {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 12px;
      font-weight: 600;
      padding: 6px 12px;
      border-radius: 999px;
      background: var(--accent-soft);
      color: #FF764D;
      border: 1px solid rgba(255, 60, 0, 0.3);
    }
    .dot { width: 8px; height: 8px; border-radius: 50%; background: ${dbBadgeColor}; }
    .meta {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 12px;
      margin: 20px 0;
    }
    .stat {
      background: #1B1918;
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 12px 14px;
    }
    .stat-label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); }
    .stat-value { font-size: 14px; font-weight: 600; margin-top: 4px; word-break: break-word; }
    h2 { font-size: 13px; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); margin: 22px 0 10px; }
    .endpoints {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
      gap: 8px;
    }
    .ep {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 12.5px;
      padding: 9px 12px;
      background: #1B1918;
      border: 1px solid var(--border);
      border-radius: 8px;
      color: var(--text);
      text-decoration: none;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .ep span { color: var(--muted); font-size: 11px; font-family: inherit; }
    .ep:hover { border-color: var(--accent); }
    .footer {
      margin-top: 22px;
      padding-top: 16px;
      border-top: 1px solid var(--border);
      font-size: 12px;
      color: var(--muted);
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
    }
  </style>
</head>
<body>
  <main class="card">
    <div class="header">
      <div class="brand">
        <img src="/favicon.svg" alt="ClientHub API" />
        <div>
          <h1>ClientHub API</h1>
          <p>Client Management System Backend Service</p>
        </div>
      </div>
      <div class="pill">
        <span class="dot"></span>
        <span>Service Online</span>
      </div>
    </div>

    <section class="meta">
      <div class="stat">
        <div class="stat-label">Environment</div>
        <div class="stat-value">${env}</div>
      </div>
      <div class="stat">
        <div class="stat-label">Database</div>
        <div class="stat-value">${dbLabel}</div>
      </div>
      <div class="stat">
        <div class="stat-label">Uptime</div>
        <div class="stat-value">${uptimeSeconds}s</div>
      </div>
    </section>

    <h2>Core API Routes</h2>
    <section class="endpoints">
      <a class="ep" href="/api/health">/api/health <span>Health</span></a>
      <div class="ep">/api/auth/* <span>Better Auth</span></div>
      <div class="ep">/api/clients <span>Clients</span></div>
      <div class="ep">/api/projects <span>Projects</span></div>
      <div class="ep">/api/tasks <span>Tasks</span></div>
      <div class="ep">/api/users <span>Users &amp; RBAC</span></div>
      <div class="ep">/api/employee <span>Employee Portal</span></div>
      <div class="ep">/api/analytics <span>Analytics</span></div>
      <div class="ep">/api/notifications <span>Notifications</span></div>
      <div class="ep">/api/upload <span>Media Upload</span></div>
    </section>

    <footer class="footer">
      <span>REST API &amp; Session Gateway</span>
      <span>Inspect live status via GET /api/health</span>
    </footer>
  </main>
</body>
</html>`;
}
