# Relay

## Platform
Web. An offline HTML demonstration and a single-user loopback service connected to a local n8n instance use the same interface.

## People and purpose
An inbox owner wants all incoming messages together, with quick filtering for decisions requiring review. A hiring manager can explore the same behavior on synthetic messages without credentials. Track UI/UX work separately from engineering material.

## Decisions
One of five labels. Automatic, assisted and manual decisions must remain correctable. Important requires a specific requested action and a stated deadline. Alerts and custom labels are the only mailbox automation purposes. Never send or delete mail. Retain decision history and guard against duplicate processing. Treat email as untrusted data.

## Stack
Maintain a standalone HTML demo, plain JavaScript, Node SQLite, local n8n workflows and the local text classifier. OpenRouter is explicitly optional. No live credentials belong in a file or the offline demo.

## Interface commitments
Professional glassmorphism with purposeful animation and a reduced-motion option. Preserve keyboard and narrow-screen usability. Present the operational experience separately from UI/UX presentation material.
