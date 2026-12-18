import { z } from 'zod';

const text = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .refine((value) => !value.includes('\0'));
export const leadSchema = z.strictObject({
  lastName: text(80),
  company: text(255),
  country: text(80),
  email: z.string().trim().max(80).pipe(z.email()),
});
export type LeadInput = z.infer<typeof leadSchema>;
export type Job = {
  id: string;
  status: 'pending' | 'processing' | 'delivered' | 'failed';
  salesforceId: string | null;
};
export interface Store {
  submit(key: string, input: LeadInput): Promise<Job | null>;
  get(id: string): Promise<Job | null>;
  ready(): Promise<boolean>;
  claim(): Promise<{ id: string; input: LeadInput; attempt: number } | null>;
  finish(
    id: string,
    attempt: number,
    state: Exclude<Job['status'], 'processing'>,
    salesforceId?: string,
  ): Promise<void>;
}
