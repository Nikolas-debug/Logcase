"use server";

import { requireStaff } from "../auth/access";
import { createUpload, deleteImage } from "./r2";

// Staff photo check in /panel: a throwaway image under _test/, never referenced by any shop.
export async function createTestUpload() {
  await requireStaff();
  return createUpload({ shop: "_test", kind: "product" });
}

export async function deleteTestImage(id: string) {
  await requireStaff();
  if (!id.startsWith("_test/")) throw new Error("not a test image");
  await deleteImage(id);
}
