PRD: AI Disaster Rescue Coordination System
Opening…
PRD: AI Disaster Rescue Coordination System
Draft v0.1 · 27 December 2026

Overview
After a flood, earthquake, cyclone or landslide, reports arrive scattered, duplicated and incomplete. This system combines them, ranks affected zones by urgency, recommends how to allocate rescue resources and alerts the responsible authorities. The AI recommends; an authorized officer approves every dispatch.

Goals and success metrics
The targets below are proposed starting points, to be validated in drills.

Goal	Metric	Target
Fast triage	Report received to zone ranked	Under 2 minutes
Fast alerting	Officer approval to alert delivered (with network)	Under 1 minute
Accurate ranking	Agreement with expert ranking of top zones	At least 80%
Less duplication	Duplicate reports correctly merged	At least 85%
No unattended alerts	Unacknowledged critical alerts escalated	100%
Users
User	Need
Control room officer	See priorities, approve allocations, track status
Rescue team lead	Receive tasks, location and needs; report progress
Field volunteer	Submit reports, even offline
Affected citizen	Send an SOS by app, SMS or call
Administrator	Manage agencies, resources, roles and rules
Scope
First release (MVP): floods in one district; SOS intake by app, web and SMS; manual and weather-alert data; zone scoring; resource recommendations; officer approval; alerts and escalation; live map.

Later: other disaster types, satellite and drone image analysis, IoT sensors, voice call transcription, demand forecasting, multi-district coordination.

Out of scope: fully automatic dispatch and replacing official emergency numbers or command structures.

Core workflow
Functional requirements
P0 is required for the MVP; P1 follows.

ID	Requirement	Priority
FR1	Accept SOS and field reports with location, people affected, needs and photos	P0
FR2	Merge duplicates and label each report verified or unverified	P0
FR3	Score zones as critical, high, moderate or low and show the reasons	P0
FR4	Flag silent zones in hazard areas for checking	P0
FR5	Keep an inventory of teams, boats, ambulances, supplies and shelters	P0
FR6	Recommend allocations based on priority, distance, capacity and access	P0
FR7	Let officers approve, edit or reject, and log the reason	P0
FR8	Send alerts by app and SMS, track acknowledgement and escalate	P0
FR9	Show a live map of zones, teams and resources	P0
FR10	Support offline report capture with later sync	P0
FR11	Support Hindi and English, then other local languages	P1
FR12	Produce after-action reports	P1
Zone scoring
The first version uses transparent rules, so officers can understand and correct each score. Starting weights, to be tuned with disaster experts:

Factor	Weight
Immediate threat to life	35%
Number of people affected	20%
Vulnerable people (children, elderly, disabled, patients)	15%
Hazard severity and forecast	15%
Isolation and access difficulty	10%
Time without help	5%
A confirmed life-threatening report marks a zone critical regardless of its total score. Low confidence in data triggers verification and never lowers priority by itself.

Non-functional requirements
Availability: 99.9% target, hosted outside the likely disaster area with a backup region.
Low connectivity: SMS fallback and offline-first mobile app.
Scale: handle 10,000 reports per hour in the first release.
Security and privacy: role-based access, encryption, limited data retention and compliance with India's data protection law.
Auditability: record every score, recommendation, approval and alert.
Suggested architecture
A mobile and web front end, an API backend, a geospatial database such as PostgreSQL with PostGIS, a message queue for incoming reports, a scoring and allocation service, a language model for extracting details from free-text reports, and an SMS gateway.

Risks
Risk	Mitigation
False or prank reports	Verification labels and cross-checking
AI misjudges urgency	Human approval, visible reasons, manual override
Network or power failure	Offline mode, SMS, radio relay through control room
Agencies do not adopt it	Co-design with responders and run drills
Milestones
Phase	Duration	Deliverable
Discovery	2 weeks	Responder interviews and agreed scoring rules
Prototype	4 weeks	Intake, map and scoring on simulated data
MVP	6 weeks	Allocation, approval, alerts and offline mode
Pilot	4 weeks	District mock drill and fixes
Open questions
Which district and authority will pilot the system?
Is this for a hackathon, an academic project or real deployment?
What existing control room software and data sources must it connect to?
What team and budget are available?