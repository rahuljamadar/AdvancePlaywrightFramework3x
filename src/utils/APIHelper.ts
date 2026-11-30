import type { APIRequestContext, APIResponse } from '@playwright/test';
import { logger } from './logger';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface APIHeaders {
    [headerName: string]: string;
}

export interface APIQueryParams {
    [parameterName: string]: string | number | boolean | undefined;
}

export type APIRequestData = object | string | Buffer;

const MAX_API_ATTEMPTS = 3;
const RETRY_DELAY_MS = 250;
const RETRYABLE_STATUS_CODES = new Set([408, 429, 500, 502, 503, 504]);

export interface APIRequestOptions<TData extends APIRequestData | undefined = APIRequestData> {
    method: HttpMethod;
    endpoint: string;
    headers?: APIHeaders;
    query?: APIQueryParams;
    data?: TData;
}

export interface APIResponseData<TBody = unknown> {
    status: number;
    ok: boolean;
    headers: Record<string, string>;
    rawResponse: APIResponse;
    rawBody: string;
    body: TBody | null;
}

export class APIHelper {
    constructor(
        private readonly request: APIRequestContext,
        private readonly baseURL: string =
            process.env.API_BASE_URL ||
            'https://restful-booker.herokuapp.com',
        private readonly defaultHeaders: APIHeaders = {
            Accept: 'application/json',
            'Content-Type': 'application/json',
        },
    ) {}

    async get<TResponse = unknown>(
        endpoint: string,
        options: Omit<APIRequestOptions, 'method' | 'endpoint' | 'data'> = {},
    ): Promise<APIResponseData<TResponse>> {
        return this.requestAPI<TResponse, undefined>({
            ...options,
            method: 'GET',
            endpoint,
        });
    }

    async post<TResponse = unknown, TData extends APIRequestData = APIRequestData>(
        endpoint: string,
        data?: TData,
        options: Omit<APIRequestOptions<TData>, 'method' | 'endpoint' | 'data'> = {},
    ): Promise<APIResponseData<TResponse>> {
        return this.requestAPI<TResponse, TData>({
            ...options,
            method: 'POST',
            endpoint,
            data,
        });
    }

    async put<TResponse = unknown, TData extends APIRequestData = APIRequestData>(
        endpoint: string,
        data?: TData,
        options: Omit<APIRequestOptions<TData>, 'method' | 'endpoint' | 'data'> = {},
    ): Promise<APIResponseData<TResponse>> {
        return this.requestAPI<TResponse, TData>({
            ...options,
            method: 'PUT',
            endpoint,
            data,
        });
    }

    async patch<TResponse = unknown, TData extends APIRequestData = APIRequestData>(
        endpoint: string,
        data?: TData,
        options: Omit<APIRequestOptions<TData>, 'method' | 'endpoint' | 'data'> = {},
    ): Promise<APIResponseData<TResponse>> {
        return this.requestAPI<TResponse, TData>({
            ...options,
            method: 'PATCH',
            endpoint,
            data,
        });
    }

    async delete<TResponse = unknown, TData extends APIRequestData = APIRequestData>(
        endpoint: string,
        options: Omit<APIRequestOptions<TData>, 'method' | 'endpoint'> = {},
    ): Promise<APIResponseData<TResponse>> {
        return this.requestAPI<TResponse, TData>({
            ...options,
            method: 'DELETE',
            endpoint,
        });
    }

    async requestAPI<TResponse = unknown, TData extends APIRequestData | undefined = APIRequestData>(
        options: APIRequestOptions<TData>,
    ): Promise<APIResponseData<TResponse>> {
        const url = this.buildURL(options.endpoint, options.query);
        const headers = {
            ...this.defaultHeaders,
            ...options.headers,
        };
        const isAuthenticationEndpoint = new URL(url).pathname
            .split('/')
            .pop()
            ?.toLowerCase() === 'auth';

        logger.info(`[API] ${options.method} ${url}`);
        if (options.data !== undefined) {
            logger.info(
                `[API] Request body: ${this.formatBodyForLog(options.data, isAuthenticationEndpoint)}`,
            );
        }

        const rawResponse = await this.APICallWithRetry(
            options.method,
            url,
            headers,
            options.data,
        );

        const rawBody = await rawResponse.text();
        let body: TResponse | null = null;

        const contentType = rawResponse.headers()['content-type'] || '';
        if (rawBody && /(?:application|text)\/(?:[\w.-]+\+)?json\b/i.test(contentType)) {
            try {
                body = JSON.parse(rawBody) as TResponse;
            } catch (error) {
                throw new Error(
                    `[API] Invalid JSON response from ${options.method} ${url}`,
                    { cause: error },
                );
            }
        }

        logger.info(`[API] Response status: ${rawResponse.status()}`);
        logger.info(
            `[API] Response body: ${rawBody
                ? this.formatBodyForLog(rawBody, isAuthenticationEndpoint)
                : '(empty)'}`,
        );

        return {
            status: rawResponse.status(),
            ok: rawResponse.ok(),
            headers: rawResponse.headers(),
            rawResponse,
            rawBody,
            body,
        };
    }

    private async APICallWithRetry(
        method: HttpMethod,
        url: string,
        headers: APIHeaders,
        data: APIRequestData | undefined,
    ): Promise<APIResponse> {
        const isRetrySafe = method === 'GET' || method === 'PUT' || method === 'DELETE';
        const maxAttempts = isRetrySafe ? MAX_API_ATTEMPTS : 1;

        for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
            try {
                const response = await this.sendAPIRequest(method, url, headers, data);
                const shouldRetry = isRetrySafe
                    && RETRYABLE_STATUS_CODES.has(response.status())
                    && attempt < maxAttempts;

                if (!shouldRetry) {
                    return response;
                }

                logger.warn(
                    `[API] ${method} ${url} returned ${response.status()}; retrying (${attempt}/${maxAttempts - 1})`,
                );
                await response.dispose();
            } catch (error) {
                if (!isRetrySafe || !this.isRetryableNetworkError(error) || attempt === maxAttempts) {
                    throw error;
                }

                logger.warn(
                    `[API] ${method} ${url} failed with a transient network error; retrying (${attempt}/${maxAttempts - 1})`,
                );
            }

            await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS * attempt));
        }

        throw new Error(`[API] ${method} ${url} exhausted its retry attempts`);
    }

    private async sendAPIRequest(
        method: HttpMethod,
        url: string,
        headers: APIHeaders,
        data: APIRequestData | undefined,
    ): Promise<APIResponse> {
        switch (method) {
            case 'GET':
                return this.request.get(url, { headers });
            case 'POST':
                return this.request.post(url, {
                    headers,
                    data,
                });
            case 'PUT':
                return this.request.put(url, {
                    headers,
                    data,
                });
            case 'PATCH':
                return this.request.patch(url, {
                    headers,
                    data,
                });
            case 'DELETE':
                return this.request.delete(url, {
                    headers,
                    data,
                });
            default:
                throw new Error(`Unsupported HTTP method: ${method}`);
        }
    }

    private isRetryableNetworkError(error: unknown): boolean {
        const message = error instanceof Error ? error.message : String(error);
        return /ECONNRESET|ETIMEDOUT|EAI_AGAIN|ECONNREFUSED|ENETUNREACH|EHOSTUNREACH|socket hang up|network error|timed out/i
            .test(message);
    }

    private buildURL(endpoint: string, query?: APIQueryParams): string {
        const url = new URL(endpoint, this.baseURL);

        if (query) {
            for (const [name, value] of Object.entries(query)) {
                if (value !== undefined) {
                    url.searchParams.set(name, String(value));
                }
            }
        }

        return url.toString();
    }

    private formatBodyForLog(body: unknown, redactAll = false): string {
        if (redactAll) {
            return '[REDACTED]';
        }

        if (Buffer.isBuffer(body)) {
            return '[binary data omitted]';
        }

        let value = body;

        if (typeof value === 'string') {
            const text = value;
            try {
                value = JSON.parse(value) as unknown;
            } catch {
                return text;
            }
        }

        return JSON.stringify(this.redactSensitiveValues(value)) ?? String(value);
    }

    private redactSensitiveValues(value: unknown): unknown {
        if (Array.isArray(value)) {
            return value.map((item) => this.redactSensitiveValues(item));
        }

        if (value !== null && typeof value === 'object' && !Buffer.isBuffer(value)) {
            return Object.fromEntries(
                Object.entries(value).map(([key, item]) => [
                    key,
                    /password|token|secret|authorization|api[-_]?key/i.test(key)
                        ? '[REDACTED]'
                        : this.redactSensitiveValues(item),
                ]),
            );
        }

        return value;
    }
}
