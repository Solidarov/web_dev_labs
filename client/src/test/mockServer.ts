import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import api from '@/services/api';

type Answer = [status: number, data?: unknown];
// A reply may be a promise, to hold the response while the test looks at the loading state
type Reply = (config: InternalAxiosRequestConfig) => Answer | Promise<Answer>;

// Replaces only the network under the shared Axios instance; its interceptors and the stores
// stay real. Returns the list of requests that reached the "server"
export function mockServer(reply: Reply) {
  const requests: InternalAxiosRequestConfig[] = [];
  api.defaults.adapter = async (config) => {
    requests.push(config);
    const [status, data] = await reply(config);
    const response: AxiosResponse = { status, data, statusText: '', headers: {}, config };
    if (status >= 400) throw new AxiosError(`Status ${status}`, undefined, config, null, response);
    return response;
  };
  return requests;
}
