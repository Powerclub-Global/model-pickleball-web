CREATE TABLE `mp_shopping_event` (
	`id` text PRIMARY KEY NOT NULL,
	`appearance_id` text,
	`session_id` text NOT NULL,
	`kind` text NOT NULL,
	`shopify_order_id` text,
	`value_cents` integer,
	`occurred_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`raw` text,
	FOREIGN KEY (`appearance_id`) REFERENCES `mp_piece_appearance`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `mp_shopping_event_appearance_kind_idx` ON `mp_shopping_event` (`appearance_id`,`kind`);