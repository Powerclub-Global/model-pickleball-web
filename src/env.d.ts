/// <reference path="../.astro/types.d.ts" />

import type { SessionPayload } from "@/lib/auth";

declare global {
  namespace App {
    interface Locals {
      adminSession?: SessionPayload;
    }
  }
}

export {};
