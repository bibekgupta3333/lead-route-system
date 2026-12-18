# LeadRoute documentation

## Guides

- [Dashboard wireframes and navigation](guides/dashboard.md) shows how to find unassigned leads and open the right record.

- [Salesforce setup and routing lab](guides/salesforce.md) covers deployment, dashboard activation and sample data.
- [External intake](guides/intake.md) covers API requests, worker configuration and recovery.
- [Capacity experiment](guides/capacity.md) defines the workload, measurements and limits.
- [Coding requirements](guides/coding-requirements.md) explains how to extend the services.

## Architecture

Start with the [system diagram](architecture/overview.md), then trace the [routing algorithm](architecture/system-design.md) through the [data model](architecture/database.md). The [technology stack](architecture/tech-stack.md) maps tools to code.

- [ADR 0001](adr/0001-native-routing.md) explains why Apex owns routing.
- [ADR 0002](adr/0002-intake.md) explains why the intake API returns a durable receipt.

## Project

Track unfinished work in the [task breakdown](project/WBS.md). See [project memory](project/memory.md) for demo assumptions and the [changelog](../CHANGELOG.md) for changes.
