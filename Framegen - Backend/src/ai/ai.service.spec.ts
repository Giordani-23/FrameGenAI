import { Test, TestingModule } from '@nestjs/testing';
import { AiService } from './ai.service';
import { SlotCoordinateService } from './slot-coordinate.service';
import { FrameComposerService } from './frame-composer.service';
import { PromptBuilderService } from './prompt-builder.service';
import sharp from 'sharp';

describe('AI Module Services', () => {
  let aiService: AiService;
  let slotCoordinateService: SlotCoordinateService;
  let frameComposerService: FrameComposerService;
  let promptBuilderService: PromptBuilderService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AiService,
        SlotCoordinateService,
        FrameComposerService,
        PromptBuilderService,
      ],
    }).compile();

    aiService = module.get<AiService>(AiService);
    slotCoordinateService = module.get<SlotCoordinateService>(SlotCoordinateService);
    frameComposerService = module.get<FrameComposerService>(FrameComposerService);
    promptBuilderService = module.get<PromptBuilderService>(PromptBuilderService);
  });

  describe('PromptBuilderService', () => {
    it('should build clean decorative prompts without spatial slot/hole instructions', () => {
      const prompt = promptBuilderService.buildPrompt(
        'Soft pastel floral botanical garden',
        'floral',
        '#ffffff',
      );

      expect(prompt).toContain('photobooth border frame background design');
      expect(prompt).toContain('soft pastel botanical floral pattern');
      expect(prompt).not.toContain('slot');
      expect(prompt).not.toContain('lubang');
      expect(prompt).not.toContain('no dividing lines');
      expect(prompt).not.toContain('no internal boxes');
    });

    it('should support various presets (ghibli, cosmic, cyberpunk, etc.)', () => {
      const ghibliPrompt = promptBuilderService.buildPrompt('', 'ghibli');
      expect(ghibliPrompt).toContain('Studio Ghibli');

      const cosmicPrompt = promptBuilderService.buildPrompt('', 'cosmic');
      expect(cosmicPrompt).toContain('deep space celestial galaxy');
    });
  });

  describe('SlotCoordinateService', () => {
    it('should return correct dimensions for 4R portrait and landscape', () => {
      const portrait = slotCoordinateService.getDimensions('4R', 'Portrait');
      expect(portrait).toEqual({ width: 512, height: 768 });

      const landscape = slotCoordinateService.getDimensions('4R', 'Landscape');
      expect(landscape).toEqual({ width: 768, height: 512 });
    });

    it('should calculate 2, 3, and 4 slots with valid positive coordinates', () => {
      const slots2 = slotCoordinateService.calculateSlots('4R', 'Portrait', 2, true);
      expect(slots2.length).toBe(2);
      slots2.forEach((slot) => {
        expect(slot.x).toBeGreaterThan(0);
        expect(slot.y).toBeGreaterThan(0);
        expect(slot.width).toBeGreaterThan(0);
        expect(slot.height).toBeGreaterThan(0);
      });

      const slots4 = slotCoordinateService.calculateSlots('4R', 'Portrait', 4, false);
      expect(slots4.length).toBe(4);
    });
  });

  describe('FrameComposerService', () => {
    it('should punch slots in an image and produce a transparent PNG', async () => {
      // Create a solid red 512x768 test image
      const inputBuffer = await sharp({
        create: {
          width: 512,
          height: 768,
          channels: 4,
          background: { r: 255, g: 0, b: 0, alpha: 1 },
        },
      })
        .png()
        .toBuffer();

      const slots = [
        { x: 30, y: 30, width: 200, height: 300 },
        { x: 30, y: 360, width: 200, height: 300 },
      ];

      const punchedBuffer = await frameComposerService.punchSlots(
        inputBuffer,
        slots,
        512,
        768,
      );

      expect(punchedBuffer).toBeDefined();
      const metadata = await sharp(punchedBuffer).metadata();
      expect(metadata.format).toBe('png');
      expect(metadata.width).toBe(512);
      expect(metadata.height).toBe(768);
      expect(metadata.channels).toBe(4); // Has alpha channel
    });
  });

  describe('AiService', () => {
    it('should be defined', () => {
      expect(aiService).toBeDefined();
    });

    it('should throw BadRequestException if Cloudflare credentials are not configured', async () => {
      const originalAccountId = process.env.CLOUDFLARE_ACCOUNT_ID;
      const originalApiToken = process.env.CLOUDFLARE_API_TOKEN;

      delete process.env.CLOUDFLARE_ACCOUNT_ID;
      delete process.env.CLOUDFLARE_API_TOKEN;

      await expect(
        aiService.generateCloudflareAiFrame({ prompt: 'test' }),
      ).rejects.toThrow('CLOUDFLARE_ACCOUNT_ID');

      process.env.CLOUDFLARE_ACCOUNT_ID = originalAccountId;
      process.env.CLOUDFLARE_API_TOKEN = originalApiToken;
    });
  });
});
