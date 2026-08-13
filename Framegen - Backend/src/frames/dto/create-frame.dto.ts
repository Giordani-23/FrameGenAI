export class CreateFrameDto {
  name!: string;
  paperSize!: string;
  orientation!: string;
  photoSlots!: string;
  hasBranding?: boolean;
  extraTitle?: string;
  subtext?: string;
  stylePreset?: string;
  promptDescription?: string;
  imageUrl!: string;
}
