import axios, { AxiosInstance } from 'axios';

/** A small transport wrapper for documented Sportmicro resources. */
export function createSportmicroClient(
  baseURL = process.env.SPORTMICRO_BASE_URL ?? 'https://football.sportmicro.com'
): AxiosInstance {
  return axios.create({
    baseURL,
    timeout: 10_000,
    headers: { Accept: 'application/json' }
  });
}

const sportmicroClient = createSportmicroClient();
export default sportmicroClient;
