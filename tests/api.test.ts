import request from 'supertest';
import { AxiosInstance } from 'axios';
import { createApp } from '../src/index';

describe('Sportmicro HTTP boundary', () => {
  const get = jest.fn();
  const client = { get } as unknown as AxiosInstance;
  const app = createApp(client);

  beforeEach(() => get.mockReset());

  it('forwards documented match query filters and returns provider data', async () => {
    const matches = [{ id: 42 }];
    get.mockResolvedValue({ data: matches });

    const response = await request(app).get('/api/matches?season_id=2025&limit=10&lang=en');

    expect(response.status).toBe(200);
    expect(response.body).toEqual(matches);
    expect(get).toHaveBeenCalledWith('/matches', {
      params: { limit: '10', lang: 'en', season_id: 'eq.2025' }
    });
  });

  it('returns a clear gateway error when Sportmicro is unavailable', async () => {
    get.mockRejectedValue(new Error('network unavailable'));

    const response = await request(app).get('/api/matches');

    expect(response.status).toBe(502);
    expect(response.body.error).toMatch(/could not provide match data/i);
  });

  it('rejects limits above the documented maximum of 50 without calling upstream', async () => {
    const response = await request(app).get('/api/matches?limit=51');

    expect(response.status).toBe(400);
    expect(get).not.toHaveBeenCalled();
  });

  it('accepts a JSON webhook payload without claiming a provider event schema', async () => {
    const response = await request(app)
      .post('/webhooks/ingest')
      .send({ event: 'example payload supplied by a local caller' });

    expect(response.status).toBe(202);
    expect(response.body).toEqual({ accepted: true });
  });
});
