import { z } from 'zod';
import type { LeadInput } from '@leadroute/intake/contract';

const leadId = z.string().regex(/^00Q[a-zA-Z0-9]{12}([a-zA-Z0-9]{3})?$/);
const existingLead = z.object({ Id: leadId });
const createdLead = z.object({
  success: z.literal(true),
  id: leadId,
});

export class GatewayError extends Error {
  constructor(readonly status: 401 | 409 | 422 | 502 | 503 | 504) {
    super('Salesforce lead creation failed');
  }
}

function orgOrigin(value: string): string {
  if (!/^https:\/\/(?:[a-z0-9-]+\.)+my\.salesforce\.com\/?$/i.test(value)) {
    throw new Error('Expected a Salesforce My Domain HTTPS origin');
  }
  return new URL(value).origin;
}

function failure(status: number, code: string): GatewayError {
  if (code === 'REQUEST_LIMIT_EXCEEDED' || status === 429 || status === 503) {
    return new GatewayError(503);
  }
  if (status === 401 || status === 403) return new GatewayError(401);
  if (status === 504) return new GatewayError(504);
  if (status === 400) {
    if (code === 'DUPLICATES_DETECTED' || code === 'DUPLICATE_VALUE') return new GatewayError(409);
    if (
      [
        'FIELD_CUSTOM_VALIDATION_EXCEPTION',
        'INVALID_EMAIL_ADDRESS',
        'STRING_TOO_LONG',
        'INVALID_OR_NULL_FOR_RESTRICTED_PICKLIST',
        'FIELD_INTEGRITY_EXCEPTION',
        'REQUIRED_FIELD_MISSING',
      ].includes(code)
    ) {
      return new GatewayError(422);
    }
  }
  return new GatewayError(502);
}

export class SalesforceGateway {
  private readonly endpoint: string;
  readonly #accessToken: string;
  private readonly request: typeof fetch;

  constructor(instanceUrl: string, accessToken: string, request: typeof fetch = fetch) {
    this.endpoint = orgOrigin(instanceUrl) + '/services/data/v64.0/sobjects/Lead';
    if (!accessToken || /\s/.test(accessToken)) throw new Error('Invalid Salesforce access token');
    this.#accessToken = accessToken;
    this.request = request;
  }

  private async query(path: string, options: RequestInit) {
    const headers = new Headers(options.headers);
    headers.set('Authorization', 'Bearer ' + this.#accessToken);
    const response = await this.request(this.endpoint + path, {
      ...options,
      headers,
      redirect: 'error',
    });
    const body: unknown = await response.json().catch((error: unknown) => {
      if (error instanceof SyntaxError) return null;
      throw error;
    });
    return {
      status: response.status,
      body,
      code:
        Array.isArray(body) && typeof body[0]?.errorCode === 'string'
          ? String(body[0].errorCode)
          : '',
    };
  }

  private async recover(id: string, signal: AbortSignal): Promise<string> {
    const { status, body, code } = await this.query('/Intake_Id__c/' + id + '?fields=Id', {
      method: 'GET',
      signal,
    });
    if (status === 404) throw new GatewayError(409);
    if (status !== 200) throw failure(status, code);
    const record = existingLead.safeParse(body);
    if (!record.success) throw new GatewayError(502);
    return record.data.Id;
  }

  async createLead({ lastName, company, email, country }: LeadInput, id: string): Promise<string> {
    if (!z.uuid().safeParse(id).success) throw new GatewayError(422);
    const signal = AbortSignal.timeout(10_000);
    try {
      // Only the worker retries. Reusing its UUID prevents a second committed insert.
      const { status, body, code } = await this.query('', {
        method: 'POST',
        signal,
        headers: {
          'Content-Type': 'application/json',
          // Preserve the owner selected by LeadTrigger.
          'Sforce-Auto-Assign': 'FALSE',
        },
        body: JSON.stringify({
          Intake_Id__c: id,
          LastName: lastName,
          Company: company,
          Email: email,
          Country: country,
        }),
      });
      if (status === 400 && code === 'DUPLICATE_VALUE') {
        // Read only. An upsert could overwrite fields changed by the assigned rep.
        return await this.recover(id, signal);
      }
      if (status !== 201) throw failure(status, code);
      const result = createdLead.safeParse(body);
      if (!result.success) throw new GatewayError(502);
      return result.data.id;
    } catch (error) {
      if (error instanceof GatewayError) throw error;
      if (signal.aborted || (error instanceof Error && error.name === 'TimeoutError')) {
        throw new GatewayError(504);
      }
      throw new GatewayError(502);
    }
  }
}
