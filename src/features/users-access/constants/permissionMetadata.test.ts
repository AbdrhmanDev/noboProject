import { describe, expect, it } from "vitest";
import { translations } from "../../../i18n/translations";
import { USER_ACCESS_PERMISSIONS, permissionGroupLabel, permissionLabel } from "./permissionMetadata";

// Bug 2026-12-28 (dev): Inventory.ApproveWriteOff could not be granted -- it was missing from the roles screen, like six other permissions the
// API accepts. Every permission is listed, with an Arabic name, in its group.
const ar = (translations as Record<string, Record<string, string>>).ar;
const t = (key: string) => ar[key] ?? key;

describe("roles screen permissions", () => {
  it("lists every permission the API grants that was missing", () => {
    const codes = USER_ACCESS_PERMISSIONS.map((permission) => permission.code as string);
    for (const code of ["Inventory.ApproveWriteOff", "Displays.Manage", "CompanyProfile.View", "InvoiceTemplates.View", "InvoiceTemplates.Manage",
      "Invoices.IssueDebitNote", "Compliance.Manage"])
      expect(codes).toContain(code);
    expect(USER_ACCESS_PERMISSIONS.find((permission) => permission.code === "Inventory.ApproveWriteOff")?.group).toBe("Inventory");
    expect(new Set(codes).size).toBe(codes.length);
  });

  it("names every permission and group in Arabic", () => {
    for (const permission of USER_ACCESS_PERMISSIONS) {
      expect(ar[`usersAccess.permission.${permission.code}`], permission.code).toBeTruthy();
      expect(ar[`usersAccess.permissionGroup.${permission.group}`], permission.group).toBeTruthy();
    }
    expect(permissionLabel(t, { code: "Inventory.ApproveWriteOff", label: "x" })).toBe("اعتماد محاضر الإتلاف");
    expect(permissionGroupLabel(t, "Inventory")).toBe("المخزون");
    expect(permissionLabel((key) => key, { code: "Unknown.Code", label: "Fallback" })).toBe("Fallback");
  });
});
