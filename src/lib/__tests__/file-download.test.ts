import { describe, it, expect, vi, afterEach } from "vitest";

vi.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: () => false } }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { saveFile } from "@/lib/file-download";

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("saveFile en navegador", () => {
  it("conserva la extensión .zwo usando un tipo binario genérico", async () => {
    let blob: Blob | undefined;
    vi.spyOn(URL, "createObjectURL").mockImplementation((b) => { blob = b as Blob; return "blob:x"; });
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    const a = { href: "", download: "", click: vi.fn(), remove: vi.fn() };
    vi.stubGlobal("document", { createElement: () => a, body: { appendChild: vi.fn() } });
    expect(await saveFile("<workout_file/>", "sesion.zwo")).toBe("downloaded");
    expect(a.click).toHaveBeenCalledOnce();
    expect(a.download).toBe("sesion.zwo");
    expect(blob?.type).toBe("application/octet-stream");
  });
});
