import { Injectable, Logger } from '@nestjs/common';
import sharp from 'sharp';
import { SlotCoordinate } from './slot-coordinate.service';

@Injectable()
export class FrameComposerService {
  private readonly logger = new Logger(FrameComposerService.name);

  /**
   * Melubangi area slot foto pada gambar hasil generate AI agar menjadi benar-benar transparan (alpha = 0).
   * 
   * Operasi:
   * 1. Gambar raw hasil Cloudflare AI di-resize / crop sesuai resolusi target kanvas (targetWidth x targetHeight).
   * 2. Dibuat SVG mask hitam pada setiap koordinat slot.
   * 3. Komposisi Porter-Duff 'dest-out' membersihkan (alpha 0) area slot foto.
   * 4. Menghasilkan PNG dengan lubang slot transparan 100%.
   * 
   * @param generatedImageBuffer Buffer gambar mentah dari Cloudflare AI
   * @param slots Array koordinat slot foto
   * @param targetWidth Lebar resolusi target frame (opsional, fallback metadata/512)
   * @param targetHeight Tinggi resolusi target frame (opsional, fallback metadata/768)
   * @returns Buffer gambar PNG dengan alpha channel (area slot transparan)
   */
  async punchSlots(
    generatedImageBuffer: Buffer,
    slots: SlotCoordinate[],
    targetWidth?: number,
    targetHeight?: number,
  ): Promise<Buffer> {
    const metadata = await sharp(generatedImageBuffer).metadata();
    const width = targetWidth || metadata.width || 512;
    const height = targetHeight || metadata.height || 768;

    this.logger.log(
      `🔨 [PUNCH SLOTS] Memproses & melubangi ${slots.length} slot foto pada target frame ${width}x${height}px menggunakan dest-out mask.`,
    );

    // 1. Resize gambar raw ke dimensi frame target terlebih dahulu
    const resizedBuffer = await sharp(generatedImageBuffer)
      .resize(width, height, {
        fit: 'cover',
        position: 'center',
      })
      .ensureAlpha()
      .toBuffer();

    // 2. Buat elemen rect SVG untuk setiap koordinat slot foto
    const rects = slots
      .map(
        (s) =>
          `<rect x="${s.x}" y="${s.y}" width="${s.width}" height="${s.height}" rx="10" ry="10" fill="black"/>`,
      )
      .join('');

    const maskSvg = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">${rects}</svg>`;

    // 3. Aplikasikan Porter-Duff dest-out untuk mengosongkan alpha pada koordinat slot
    const punchedBuffer = await sharp(resizedBuffer)
      .composite([{ input: Buffer.from(maskSvg), blend: 'dest-out' }])
      .png()
      .toBuffer();

    return punchedBuffer;
  }
}

