import { Injectable } from '@nestjs/common';

export interface SlotCoordinate {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Dimension {
  width: number;
  height: number;
}

@Injectable()
export class SlotCoordinateService {
  /**
   * Mendapatkan resolusi dimensi piksel berdasarkan paperSize dan orientation
   */
  getDimensions(paperSize?: string, orientation?: string): Dimension {
    const sizeKey = (paperSize || '4R').toLowerCase();
    const isLandscape = (orientation || 'Portrait').toLowerCase() === 'landscape';

    const map: Record<string, Dimension> = {
      '2r': { width: 512, height: 716 },
      '4r': { width: 512, height: 768 },
      'strip': { width: 512, height: 1280 },
    };

    const dims = map[sizeKey] || map['4r'];
    return isLandscape
      ? { width: dims.height, height: dims.width }
      : { width: dims.width, height: dims.height };
  }

  /**
   * Menghitung koordinat presisi tiap slot foto dalam piksel.
   * Ini adalah SINGLE SOURCE OF TRUTH untuk geometri slot foto pada frame photobooth.
   * Digunakan untuk:
   * 1. Melubangi frame AI agar transparan (FrameComposerService)
   * 2. Menempatkan foto asli tamu ke dalam frame saat proses printing/exporting.
   */
  calculateSlots(
    paperSize?: string,
    orientation?: string,
    photoSlots?: number,
    hasText?: boolean,
  ): SlotCoordinate[] {
    const { width: totalWidth, height: totalHeight } = this.getDimensions(
      paperSize,
      orientation,
    );

    const isLandscape = (orientation || 'Portrait').toLowerCase() === 'landscape';
    const count = Math.max(1, Math.min(Number(photoSlots) || 2, 4));

    // Margin & Padding
    const paddingX = Math.round(totalWidth * 0.06);
    const paddingTop = Math.round(totalHeight * 0.05);
    // Reservasi area bawah untuk teks/subtext branding
    const paddingBottom = hasText
      ? Math.round(totalHeight * 0.14)
      : Math.round(totalHeight * 0.05);

    const availableWidth = totalWidth - paddingX * 2;
    const availableHeight = totalHeight - paddingTop - paddingBottom;

    const slots: SlotCoordinate[] = [];

    if (count === 1) {
      slots.push({
        x: paddingX,
        y: paddingTop,
        width: availableWidth,
        height: availableHeight,
      });
    } else if (count === 4) {
      // 2x2 Grid Layout
      const gapX = Math.round(availableWidth * 0.03);
      const gapY = Math.round(availableHeight * 0.03);
      const slotWidth = Math.floor((availableWidth - gapX) / 2);
      const slotHeight = Math.floor((availableHeight - gapY) / 2);

      slots.push(
        { x: paddingX, y: paddingTop, width: slotWidth, height: slotHeight },
        { x: paddingX + slotWidth + gapX, y: paddingTop, width: slotWidth, height: slotHeight },
        { x: paddingX, y: paddingTop + slotHeight + gapY, width: slotWidth, height: slotHeight },
        { x: paddingX + slotWidth + gapX, y: paddingTop + slotHeight + gapY, width: slotWidth, height: slotHeight },
      );
    } else {
      // 2 or 3 Slots
      if (isLandscape) {
        // Horizontal row
        const gap = Math.round(availableWidth * 0.03);
        const slotWidth = Math.floor((availableWidth - gap * (count - 1)) / count);
        const slotHeight = availableHeight;

        for (let i = 0; i < count; i++) {
          slots.push({
            x: paddingX + i * (slotWidth + gap),
            y: paddingTop,
            width: slotWidth,
            height: slotHeight,
          });
        }
      } else {
        // Vertical column
        const gap = Math.round(availableHeight * 0.03);
        const slotHeight = Math.floor((availableHeight - gap * (count - 1)) / count);
        const slotWidth = availableWidth;

        for (let i = 0; i < count; i++) {
          slots.push({
            x: paddingX,
            y: paddingTop + i * (slotHeight + gap),
            width: slotWidth,
            height: slotHeight,
          });
        }
      }
    }

    return slots;
  }
}
