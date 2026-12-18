interface LeadRecord {
  Name: string;
  Country?: string;
  CreatedDate: string;
  OwnerId: string;
  Id: string;
  Company: string;
  Owner?: { Name?: string };
  Routing_Status__c?: string;
}

export interface Page {
  recent: LeadRecord[];
  nextCursor?: string | null;
}
export interface Snapshot extends Page {
  canCreate: boolean;
  matched: number;
  routed: number;
  queued: number;
  total: number;
  assigned: number;
  duplicates: number;
}

const colors = new Map([
  ['Matched', 'matched'],
  ['Routed', 'routed'],
  ['Queued', 'queued'],
  ['Duplicate', 'duplicate'],
]);

export function assignmentRow(lead: LeadRecord) {
  const status = lead.Routing_Status__c || 'Unclassified';
  return {
    id: lead.Id,
    name: lead.Name || 'Open lead',
    country: lead.Country || '—',
    created: lead.CreatedDate,
    ownerId: lead.OwnerId?.startsWith('005') && lead.Owner?.Name ? lead.OwnerId : undefined,
    company: lead.Company,
    owner: lead.Owner?.Name || 'Unavailable',
    status,
    badge: 'badge ' + (colors.get(status) ?? 'neutral'),
  };
}
