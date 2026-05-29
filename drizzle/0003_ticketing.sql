CREATE TABLE `mp_attendee` (
	`id` text PRIMARY KEY NOT NULL,
	`event_id` text NOT NULL,
	`email` text NOT NULL,
	`first_name` text,
	`last_name` text,
	`phone` text,
	`source_platform` text NOT NULL,
	`source_order_id` text,
	`tier` text DEFAULT 'general' NOT NULL,
	`qr_token` text NOT NULL,
	`checked_in_at` integer,
	`raw` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`event_id`) REFERENCES `mp_events`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `mp_attendee_qr_token_unique` ON `mp_attendee` (`qr_token`);--> statement-breakpoint
CREATE UNIQUE INDEX `mp_attendee_event_email_uq` ON `mp_attendee` (`event_id`,`email`);--> statement-breakpoint
CREATE INDEX `mp_attendee_event_checkedin_idx` ON `mp_attendee` (`event_id`,`checked_in_at`);--> statement-breakpoint
CREATE TABLE `mp_ticket_source` (
	`id` text PRIMARY KEY NOT NULL,
	`event_id` text NOT NULL,
	`platform` text NOT NULL,
	`external_id` text,
	`webhook_secret` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`event_id`) REFERENCES `mp_events`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `mp_ticket_source_event_platform_idx` ON `mp_ticket_source` (`event_id`,`platform`);