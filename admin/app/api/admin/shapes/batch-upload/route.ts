import { execute, getR2 } from "@/lib/db";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

export interface BatchUploadItem {
  id: string;
  label: string;
  role: "problem" | "option" | "target" | string;
  dataUrl: string; // data:image/png;base64,...
  questionCode?: string;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { items?: BatchUploadItem[] };
    const items = body?.items;

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { error: "No shape items provided in batch upload payload." },
        { status: 400 }
      );
    }

    // Ensure target local upload directory exists
    const uploadDir = path.resolve(process.cwd(), "public", "uploads", "shapes");
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }

    // Check Cloudflare R2 bucket availability
    let r2Bucket: any = null;
    try {
      r2Bucket = await getR2();
    } catch {
      // In local dev without Cloudflare Worker runtime, fallback smoothly to local storage
    }

    const uploadedList: Array<{
      id: string;
      label: string;
      role: string;
      url: string;
      r2Key: string;
      fileSize: number;
    }> = [];

    const now = Date.now();

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (!item.dataUrl || !item.dataUrl.includes(",")) {
        continue;
      }

      // Parse base64 header
      const parts = item.dataUrl.split(",");
      const mimeMatch = parts[0].match(/:(.*?);/);
      const mimeType = mimeMatch ? mimeMatch[1] : "image/png";
      const ext = mimeType.includes("jpeg") ? "jpg" : mimeType.includes("webp") ? "webp" : "png";

      const buffer = Buffer.from(parts[1], "base64");
      const randomSuffix = crypto.randomBytes(3).toString("hex");
      const safeLabel = (item.label || `slice_${i + 1}`)
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, "_")
        .slice(0, 20);

      const filename = `nv_${safeLabel}_${now}_${randomSuffix}.${ext}`;
      const r2Key = `shapes/non_verbal/${filename}`;
      const localFilePath = path.join(uploadDir, filename);

      // 1. Write file to local disk
      fs.writeFileSync(localFilePath, buffer);

      // 2. Upload to Cloudflare R2 if available
      if (r2Bucket && typeof r2Bucket.put === "function") {
        try {
          await r2Bucket.put(r2Key, buffer, {
            httpMetadata: {
              contentType: mimeType,
              cacheControl: "public, max-age=31536000, immutable"
            },
            customMetadata: {
              label: item.label,
              role: item.role,
              uploadedAt: new Date().toISOString()
            }
          });
        } catch (r2Err) {
          console.warn("[R2 Batch Upload Warning]", r2Err);
        }
      }

      const fileUrl = `/uploads/shapes/${filename}`;

      // 3. Register shape metadata in database
      try {
        await execute(
          `
          INSERT INTO custom_shapes (name, file_url, r2_key, mime_type, file_size, category, tags, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
        `,
          [
            item.label || `Non-Verbal ${item.role} ${i + 1}`,
            fileUrl,
            r2Key,
            mimeType,
            buffer.length,
            "non_verbal_slice",
            `non_verbal, sliced, ${item.role}`
          ]
        );
      } catch (dbErr) {
        console.warn("[DB Shape Insertion Warning]", dbErr);
      }

      uploadedList.push({
        id: item.id,
        label: item.label,
        role: item.role,
        url: fileUrl,
        r2Key,
        fileSize: buffer.length
      });
    }

    return NextResponse.json({
      success: true,
      count: uploadedList.length,
      uploaded: uploadedList
    });
  } catch (error: any) {
    console.error("[Batch Upload Error]", error);
    return NextResponse.json(
      { error: error?.message || "Failed to process batch image upload." },
      { status: 500 }
    );
  }
}
