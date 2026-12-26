import express, { Express, Request, Response } from 'express';
import sportmicroClient from './api/sportmicroClient';

interface MatchQuery {
  offset?: string;
  limit?: string;
  lang?: string;
  season_id?: string;
  tournament_id?: string;
}

export function createApp(client = sportmicroClient): Express {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.get('/health', (_req: Request, res: Response) => {
    res.status(200).json({ status: 'ok' });
  });

  app.get('/api/matches', async (req: Request, res: Response) => {
    const query: MatchQuery = {};
    for (const key of ['offset', 'limit', 'lang', 'season_id', 'tournament_id'] as const) {
      const value = req.query[key];
      if (typeof value === 'string' && value.trim()) query[key] = value.trim();
    }

    if (query.limit && (!/^\d+$/.test(query.limit) || Number(query.limit) > 50)) {
      res.status(400).json({ error: 'limit must be an integer from 0 to 50.' });
      return;
    }
    if (query.offset && !/^\d+$/.test(query.offset)) {
      res.status(400).json({ error: 'offset must be a non-negative integer.' });
      return;
    }
    if (query.season_id) query.season_id = `eq.${query.season_id}`;
    if (query.tournament_id) query.tournament_id = `eq.${query.tournament_id}`;

    try {
      const response = await client.get('/matches', { params: query });
      res.status(200).json(response.data);
    } catch {
      res.status(502).json({
        error: 'Sportmicro could not provide match data. Try again later or check API availability.'
      });
    }
  });

  app.post('/webhooks/ingest', (req: Request, res: Response) => {
    if (!req.is('application/json') || req.body === undefined) {
      res.status(415).json({ error: 'Send a JSON request body.' });
      return;
    }
    res.status(202).json({ accepted: true });
  });

  return app;
}

const app = createApp();
export default app;
