// Pin mutations for the live cockpit. Plain async functions; the API
// endpoint layer authenticates via lib/session.ts and delegates here.

import { z } from "zod";
import { prisma } from "@/lib/prisma";

const PinInput = z.object({
  show_id: z.string().min(1),
  product_id: z.string().min(1),
  look_number: z.number().int().positive().nullable(),
});

export async function pinProduct(formData: FormData, adminUserId: string) {
  const data = PinInput.parse({
    show_id: String(formData.get("show_id") ?? ""),
    product_id: String(formData.get("product_id") ?? ""),
    look_number: formData.get("look_number")
      ? parseInt(String(formData.get("look_number")), 10)
      : null,
  });

  return prisma.pinnedProduct.create({
    data: {
      show_id: data.show_id,
      product_id: data.product_id,
      look_number: data.look_number,
      pinned_by_id: adminUserId,
    },
  });
}

export async function unpinProduct(pinId: string) {
  return prisma.pinnedProduct.update({
    where: { id: pinId },
    data: { unpinned_at: new Date() },
  });
}

export async function unpinAll(showId: string) {
  return prisma.pinnedProduct.updateMany({
    where: { show_id: showId, unpinned_at: null },
    data: { unpinned_at: new Date() },
  });
}

export async function markProductSoldOut(productId: string) {
  return prisma.product.update({
    where: { id: productId },
    data: { status: "SOLD_OUT" },
  });
}

export async function markProductActive(productId: string) {
  return prisma.product.update({
    where: { id: productId },
    data: { status: "ACTIVE" },
  });
}
