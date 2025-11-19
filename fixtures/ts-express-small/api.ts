// fixtures/ts-express-small/api.ts
import axios from 'axios';

export async function fetchExternalData() {
  return axios.get('https://example.com/api/data');
}
