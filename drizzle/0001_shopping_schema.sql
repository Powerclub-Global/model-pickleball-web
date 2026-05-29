CREATE TABLE `mp_brand` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`contact_email` text,
	`shopify_domain` text,
	`shopify_storefront_token` text,
	`tier` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `mp_collection` (
	`id` text PRIMARY KEY NOT NULL,
	`brand_id` text NOT NULL,
	`event_id` text,
	`name` text NOT NULL,
	`uploaded_at` integer,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`brand_id`) REFERENCES `mp_brand`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`event_id`) REFERENCES `mp_events`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `mp_collection_brand_idx` ON `mp_collection` (`brand_id`);--> statement-breakpoint
CREATE INDEX `mp_collection_event_idx` ON `mp_collection` (`event_id`);--> statement-breakpoint
CREATE TABLE `mp_look` (
	`id` text PRIMARY KEY NOT NULL,
	`event_id` text NOT NULL,
	`ordinal` integer NOT NULL,
	`model_id` text NOT NULL,
	`notes` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`event_id`) REFERENCES `mp_events`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`model_id`) REFERENCES `mp_model`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `mp_look_event_ordinal_idx` ON `mp_look` (`event_id`,`ordinal`);--> statement-breakpoint
CREATE TABLE `mp_look_piece` (
	`look_id` text NOT NULL,
	`piece_id` text NOT NULL,
	`ordinal` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`look_id`, `piece_id`),
	FOREIGN KEY (`look_id`) REFERENCES `mp_look`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`piece_id`) REFERENCES `mp_piece`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `mp_model` (
	`id` text PRIMARY KEY NOT NULL,
	`first_name` text NOT NULL,
	`last_name` text NOT NULL,
	`stage_name` text,
	`agency` text,
	`email` text,
	`phone` text,
	`measurements` text,
	`socials` text,
	`social_stats` text,
	`availability` text,
	`status` text DEFAULT 'prospect' NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `mp_piece` (
	`id` text PRIMARY KEY NOT NULL,
	`collection_id` text NOT NULL,
	`name` text NOT NULL,
	`shopify_product_id` text,
	`shopify_variant_id` text,
	`thumbnail_url` text,
	`price_cents` integer,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`collection_id`) REFERENCES `mp_collection`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `mp_piece_appearance` (
	`id` text PRIMARY KEY NOT NULL,
	`stream_id` text NOT NULL,
	`look_id` text,
	`piece_id` text NOT NULL,
	`model_id` text NOT NULL,
	`started_at` integer NOT NULL,
	`ended_at` integer,
	`vod_start_ms` integer,
	`vod_end_ms` integer,
	FOREIGN KEY (`stream_id`) REFERENCES `mp_streams`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`look_id`) REFERENCES `mp_look`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`piece_id`) REFERENCES `mp_piece`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`model_id`) REFERENCES `mp_model`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `mp_piece_appearance_stream_start_idx` ON `mp_piece_appearance` (`stream_id`,`started_at`);