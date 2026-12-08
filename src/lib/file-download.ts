import { Capacitor } from "@capacitor/core";
import { toast } from "sonner";
import { tr } from "@/lib/i18n";

/** MIME usado en navegador: evita que Chrome Android añada ".xml"/".txt" a extensiones que no conoce (.zwo, .fit). */
export const DOWNLOAD_MIME = "application/octet-stream";

function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => {
      const data = typeof reader.result === "string" ? reader.result.split(",")[1] : undefined;
      if (data === undefined) reject(new Error("File unavailable"));
      else resolve(data);
    };
    reader.readAsDataURL(blob);
  });
}

/** Entrega un archivo generado en cliente: Documentos/Globero (o compartir) en la app nativa, descarga en navegador. */
export async function saveFile(content: BlobPart, filename: string): Promise<"native-saved" | "shared" | "downloaded"> {
  const blob = new Blob([content], { type: DOWNLOAD_MIME });
  if (Capacitor.isNativePlatform()) {
    const { Filesystem, Directory } = await import("@capacitor/filesystem");
    const data = await toBase64(blob);
    try {
      await Filesystem.writeFile({ path: `Globero/${filename}`, data, directory: Directory.Documents, recursive: true });
      toast.success(`${tr("Guardado en")} Documentos/Globero/${filename}`);
      return "native-saved";
    } catch (err) {
      console.error(err);
      const file = await Filesystem.writeFile({ path: filename, data, directory: Directory.Cache });
      const { Share } = await import("@capacitor/share");
      await Share.share({ title: filename, files: [file.uri], dialogTitle: filename });
      return "shared";
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
  return "downloaded";
}

function reportError(err: unknown) {
  console.error(err);
  toast.error(tr("No se pudo guardar el archivo"));
}

/** Variante para manejadores de clic síncronos. */
export function saveFileNow(content: BlobPart, filename: string): void {
  void saveFile(content, filename).catch(reportError);
}
