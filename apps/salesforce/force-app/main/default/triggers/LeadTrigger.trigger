trigger LeadTrigger on Lead(before insert) {
    LeadRoutingService.assignLeads(Trigger.new);
}
