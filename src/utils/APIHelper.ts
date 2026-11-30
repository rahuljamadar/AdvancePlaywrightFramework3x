/**
 * ## API Helper
 * - Reusable helper for GET, POST, PUT, PATCH, and DELETE requests.
 * - Supports Page and APIRequestContext, shared request options, and retries.
 */

import type { APIRequestContext, APIResponse, Page } from '@playwright/test';
import { logger } from './logger';

export type ApiContext = Page | APIRequestContext;
export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
export type ApiRequestData = object | string | Buffer;

export interface ApiRequestOptions {
    url: string;
    method: HttpMethod;
    headers?: Record<string, string>;
    data?: ApiRequestData;
    params?: Record<string, string>;
    timeout?: number;
}

export interface RetryOptions {
    condition: (response: APIResponse) => Promise<boolean> | boolean;
    pollingInterval?: number;
    retryCount?: number;
}

const RETRYABLE_NETWORK_ERROR =
    /ECONNRESET|ETIMEDOUT|EAI_AGAIN|ECONNREFUSED|ENETUNREACH|EHOSTUNREACH|socket hang up|network error|timed out/i;
const SENSITIVE_FIELD = /password|token|secret|authorization|api[-_]?key/i;
const RETRYABLE_STATUS_CODES = new Set([408, 429, 500, 502, 503, 504]);
const DEFAULT_RETRY_COUNT = 3;
const DEFAULT_RETRY_INTERVAL_MS = 250;

export class ApiHelper {
    private readonly context: ApiContext;

    constructor(
        context: ApiContext,
        private readonly baseURL: string =
            process.env.API_BASE_URL || 'https://restful-booker.herokuapp.com',
    ) {
        this.context = context;
    }

    private getRequest(): APIRequestContext {
        if ('context' in this.context) {
            return this.context.context().request;
        }

        return this.context;
    }

    async callApi(options: ApiRequestOptions): Promise<APIResponse> {
        const { url, method, headers, data, params, timeout } = options;
        const request = this.getRequest();
        const fullUrl = this.buildUrl(url, params);
        const safeUrl = this.formatUrlForLog(fullUrl);
        const requestHeaders = {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            ...headers,
        };
        const isAuthenticationEndpoint = new URL(fullUrl).pathname
            .split('/')
            .pop()
            ?.toLowerCase() === 'auth';

        logger.info(`[API] ${method} ${safeUrl}`);
        if (data !== undefined) {
            logger.info(
                `[API] Request body: ${this.formatBodyForLog(data, isAuthenticationEndpoint)}`,
            );
        }

        let response: APIResponse;
        switch (method) {
            case 'GET':
                response = await request.get(fullUrl, { headers: requestHeaders, timeout });
                break;
            case 'POST':
                response = await request.post(fullUrl, { headers: requestHeaders, data, timeout });
                break;
            case 'PUT':
                response = await request.put(fullUrl, { headers: requestHeaders, data, timeout });
                break;
            case 'DELETE':
                response = await request.delete(fullUrl, { headers: requestHeaders, data, timeout });
                break;
            case 'PATCH':
                response = await request.patch(fullUrl, { headers: requestHeaders, data, timeout });
                break;
            default:
                throw new Error(`Unsupported HTTP method: ${String(method)}`);
        }

        logger.info(`[API] Response status: ${response.status()}`);
        const responseBody = await response.text();
        logger.info(
            `[API] Response body: ${responseBody
                ? this.formatBodyForLog(responseBody, isAuthenticationEndpoint)
                : '(empty)'}`,
        );

        return response;
    }

    async callApiWithRetry(
        options: ApiRequestOptions,
        retryOptions: RetryOptions,
    ): Promise<APIResponse> {
        const { condition, pollingInterval = 5000, retryCount = 3 } = retryOptions;
        if (!Number.isInteger(retryCount) || retryCount < 1) {
            throw new RangeError('retryCount must be a positive integer');
        }
        if (!Number.isFinite(pollingInterval) || pollingInterval < 0) {
            throw new RangeError('pollingInterval must be a non-negative number');
        }

        const canRetry = options.method === 'GET'
            || options.method === 'PUT'
            || options.method === 'DELETE';
        const maxAttempts = canRetry ? retryCount : 1;
        let lastResponse: APIResponse | null = null;

        for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
            lastResponse = null;
            try {
                lastResponse = await this.callApi(options);
            } catch (error) {
                if (
                    !canRetry
                    || !this.isRetryableNetworkError(error)
                    || attempt === maxAttempts
                ) {
                    throw error;
                }

                logger.warn(
                    `[API] ${options.method} ${this.formatUrlForLog(this.buildUrl(options.url, options.params))} failed with a transient network error; retrying (${attempt}/${maxAttempts - 1})`,
                );
            }

            if (lastResponse) {
                if (await condition(lastResponse)) {
                    return lastResponse;
                }

                if (attempt < maxAttempts) {
                    logger.warn(
                        `[API] ${options.method} ${this.formatUrlForLog(this.buildUrl(options.url, options.params))} did not meet the retry condition; retrying (${attempt}/${maxAttempts - 1})`,
                    );
                    await lastResponse.dispose();
                }
            }

            if (attempt < maxAttempts) {
                await new Promise((resolve) => setTimeout(resolve, pollingInterval));
            }
        }

        if (lastResponse) {
            return lastResponse;
        }

        throw new Error(
            `[API] ${options.method} ${this.formatUrlForLog(this.buildUrl(options.url, options.params))} did not return a response`,
        );
    }

    async get(
        url: string,
        options?: Omit<ApiRequestOptions, 'url' | 'method'>,
    ): Promise<APIResponse> {
        return this.callApiWithDefaultRetry({ url, method: 'GET', ...options });
    }

    async post(
        url: string,
        data?: ApiRequestData,
        options?: Omit<ApiRequestOptions, 'url' | 'method' | 'data'>,
    ): Promise<APIResponse> {
        return this.callApiWithDefaultRetry({ url, method: 'POST', data, ...options });
    }

    async put(
        url: string,
        data?: ApiRequestData,
        options?: Omit<ApiRequestOptions, 'url' | 'method' | 'data'>,
    ): Promise<APIResponse> {
        return this.callApiWithDefaultRetry({ url, method: 'PUT', data, ...options });
    }

    async delete(
        url: string,
        options?: Omit<ApiRequestOptions, 'url' | 'method'>,
    ): Promise<APIResponse> {
        return this.callApiWithDefaultRetry({ url, method: 'DELETE', ...options });
    }

    async patch(
        url: string,
        data?: ApiRequestData,
        options?: Omit<ApiRequestOptions, 'url' | 'method' | 'data'>,
    ): Promise<APIResponse> {
        return this.callApiWithDefaultRetry({ url, method: 'PATCH', data, ...options });
    }

    private callApiWithDefaultRetry(options: ApiRequestOptions): Promise<APIResponse> {
        return this.callApiWithRetry(options, {
            condition: (response) => !RETRYABLE_STATUS_CODES.has(response.status()),
            pollingInterval: DEFAULT_RETRY_INTERVAL_MS,
            retryCount: DEFAULT_RETRY_COUNT,
        });
    }

    async parseJsonResponse<T>(response: APIResponse): Promise<T> {
        return await response.json() as T;
    }

    isSuccess(response: APIResponse): boolean {
        const status = response.status();
        return status >= 200 && status < 300;
    }

    isFailureClient(response: APIResponse): boolean {
        const status = response.status();
        return status >= 400 && status < 500;
    }

    private buildUrl(url: string, params?: Record<string, string>): string {
        const fullUrl = new URL(url, this.baseURL);
        if (params) {
            for (const [name, value] of Object.entries(params)) {
                fullUrl.searchParams.set(name, value);
            }
        }
        return fullUrl.toString();
    }

    private formatUrlForLog(url: string): string {
        const safeUrl = new URL(url);
        for (const name of safeUrl.searchParams.keys()) {
            if (SENSITIVE_FIELD.test(name)) {
                safeUrl.searchParams.set(name, '[REDACTED]');
            }
        }
        return safeUrl.toString();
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
                    SENSITIVE_FIELD.test(key)
                        ? '[REDACTED]'
                        : this.redactSensitiveValues(item),
                ]),
            );
        }
        return value;
    }

    private isRetryableNetworkError(error: unknown): boolean {
        const message = error instanceof Error ? error.message : String(error);
        return RETRYABLE_NETWORK_ERROR.test(message);
    }
}

export { ApiHelper as APIHelper };
