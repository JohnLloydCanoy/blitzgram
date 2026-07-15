import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { createServer, getServerPort } from '@devvit/web/server';
import { api } from './routes/api';
import { forms } from './routes/forms';
import { menu } from './routes/menu';
import { triggers } from './routes/triggers';

const app = new Hono();
const internal = new Hono();

// Wire up the internal router group
internal.route('/menu', menu);
internal.route('/form', forms);
internal.route('/triggers', triggers);

// Attach groups to the main app
app.route('/api', api);
app.route('/internal', internal);

// Start the Hono server
serve({
  fetch: app.fetch,
  createServer,
  port: getServerPort(),
});

// Configure the Devvit wrapper
export default createServer({
  fetch: app.fetch,
  menuItems: [
    {
      label: '⚙️ Set Daily Magic Words',
      location: 'post',
      forUserType: 'moderator',
      // MATCHED PATH: Now properly points to the /internal namespace!
      action: '/internal/menu/set-magic-words',
    },
  ],
} as any);
