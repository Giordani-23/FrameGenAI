import {
  Injectable,
  InternalServerErrorException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { GenerateFrameDto } from './dto/generate-frame.dto';
import { SlotCoordinateService, SlotCoordinate } from './slot-coordinate.service';
import { FrameComposerService } from './frame-composer.service';
import { PromptBuilderService } from './prompt-builder.service';

export interface GenerateAiFrameResponse {
  imageUrl: string;
  finalPrompt: string;
  slots: SlotCoordinate[];
  width: number;
  height: number;
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(
    private readonly slotCoordinateService: SlotCoordinateService,
    private readonly frameComposerService: FrameComposerService,
    private readonly promptBuilderService: PromptBuilderService,
  ) {}

  /**
   * Pipeline AI Frame Generator:
   * 1. Dapatkan resolusi fisik target & hitung koordinat slot presisi via SlotCoordinateService
   * 2. Bangun prompt dekoratif murni via PromptBuilderService (tanpa instruksi spasial slot)
   * 3. Request ke Cloudflare Workers AI model @cf/black-forest-labs/flux-1-schnell
   *    - Payload ketat: HANYA `prompt` dan `steps` (1-8), TANPA properti `seed`
   *    - Timeout guard 60 detik via AbortController
   * 4. Post-processing pelubangan slot transparan via FrameComposerService (Sharp dest-out)
   * 5. Return PNG Data URI transparan + metadata
   */
  async generateCloudflareAiFrame(
    dto: GenerateFrameDto,
  ): Promise<GenerateAiFrameResponse> {
    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
    const apiToken = process.env.CLOUDFLARE_API_TOKEN;

    if (
      !accountId ||
      !apiToken ||
      accountId.includes('your_cloudflare') ||
      apiToken.includes('your_cloudflare')
    ) {
      throw new BadRequestException(
        'CLOUDFLARE_ACCOUNT_ID atau CLOUDFLARE_API_TOKEN belum dikonfigurasi secara valid di file .env backend NestJS.',
      );
    }

    // 1. Dapatkan resolusi fisik target & hitung koordinat slot presisi
    const { width, height } = this.slotCoordinateService.getDimensions(
      dto.paperSize,
      dto.orientation,
    );
    const slots = this.slotCoordinateService.calculateSlots(
      dto.paperSize,
      dto.orientation,
      dto.photoSlots,
      dto.hasText,
    );

    // 2. Susun prompt dekoratif murni
    const finalPrompt = dto.prompt && dto.prompt.includes('photobooth border frame')
      ? dto.prompt.slice(0, 2048)
      : this.promptBuilderService.buildPrompt(
          dto.prompt,
          dto.stylePreset,
          dto.titleColor,
        ).slice(0, 2048);

    const steps = Math.min(Math.max(Number(dto.steps) || 4, 1), 8);

    this.logger.log(`\n======================================================`);
    this.logger.log(`🎨 [AI PIPELINE] Request Generate Frame:`);
    this.logger.log(
      `📄 Paper: ${dto.paperSize || '4R'} | Orient: ${dto.orientation || 'Portrait'} | Slots: ${dto.photoSlots || 2} | HasText: ${!!dto.hasText}`,
    );
    this.logger.log(`📐 Target Resolution: ${width}x${height} | Steps: ${steps}`);
    this.logger.log(`💬 Final Prompt Sent to Cloudflare:\n"${finalPrompt}"`);
    this.logger.log(`======================================================\n`);

    // 3. Siapkan request payload ketat (HANYA prompt & steps sesuai skema Workers AI)
    const cfUrl = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/@cf/black-forest-labs/flux-1-schnell`;
    const cfPayload: { prompt: string; steps: number } = {
      prompt: finalPrompt,
      steps: steps,
    };

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60000); // 60 detik timeout

    try {
      this.logger.log(`📡 Menghubungi Cloudflare Workers AI FLUX.1 (Timeout 60s)...`);
      const response = await fetch(cfUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(cfPayload),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorText = await response.text();
        this.logger.error(`Cloudflare AI API Error (${response.status}): ${errorText}`);
        throw new Error(`Cloudflare AI API Error (${response.status}): ${errorText}`);
      }

      let rawImageBuffer: Buffer;
      const contentType = response.headers.get('content-type') || '';

      if (contentType.includes('application/json')) {
        const jsonResult = await response.json();
        let b64Str = '';
        if (jsonResult && jsonResult.result && jsonResult.result.image) {
          b64Str = jsonResult.result.image;
        } else if (jsonResult && jsonResult.result && typeof jsonResult.result === 'string') {
          b64Str = jsonResult.result;
        } else {
          throw new Error(
            `Format JSON response dari Cloudflare tidak valid: ${JSON.stringify(jsonResult)}`,
          );
        }
        if (b64Str.startsWith('data:')) {
          b64Str = b64Str.split(',')[1];
        }
        rawImageBuffer = Buffer.from(b64Str, 'base64');
      } else {
        const arrayBuffer = await response.arrayBuffer();
        rawImageBuffer = Buffer.from(arrayBuffer);
      }

      // 4. Post-processing: Melubangi slot foto secara presisi dengan Sharp (dest-out)
      const punchedBuffer = await this.frameComposerService.punchSlots(
        rawImageBuffer,
        slots,
        width,
        height,
      );

      const finalBase64 = `data:image/png;base64,${punchedBuffer.toString('base64')}`;

      return {
        imageUrl: finalBase64,
        finalPrompt,
        slots,
        width,
        height,
      };
    } catch (error: any) {
      clearTimeout(timeoutId);

      if (error.name === 'AbortError') {
        this.logger.error('Koneksi ke Cloudflare AI Timeout (60 detik).');
        throw new InternalServerErrorException(
          'Koneksi ke Cloudflare AI Timeout (60 detik). Silakan periksa koneksi internet Anda atau coba beberapa saat lagi.',
        );
      }

      if (error.code === 'UND_ERR_CONNECT_TIMEOUT' || error.message?.includes('fetch failed')) {
        this.logger.error(`Koneksi jaringan ke Cloudflare gagal: ${error.message}`);
        throw new InternalServerErrorException(
          `Gagal terhubung ke server Cloudflare AI: Masalah koneksi jaringan (timeout/offline). Pastikan koneksi internet aktif.`,
        );
      }

      this.logger.error('Error generating AI Frame:', error);
      throw new InternalServerErrorException(
        error.message || 'Gagal memproses gambar dari Cloudflare Workers AI',
      );
    }
  }
}

