interface LeadRecord {
  Id: string;
  Company: string;
  Owner?: { Name?: string };
  Routing_Status__c?: string;
}

export interface Snapshot {
  total: number;
  assigned: number;
  duplicates: number;
  recent: LeadRecord[];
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
    company: lead.Company,
    owner: lead.Owner?.Name || 'Unavailable',
    status,
    badge: 'badge ' + (colors.get(status) ?? 'neutral'),
  };
}
