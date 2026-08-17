export class GenerateFrameDto {
  prompt!: string;
  paperSize?: string;
  orientation?: string;
  photoSlots?: number;
  hasText?: boolean;
  stylePreset?: string;
  titleColor?: string;
  steps?: number;
  seed?: number;
}

