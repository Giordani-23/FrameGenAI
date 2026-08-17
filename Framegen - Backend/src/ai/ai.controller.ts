import { Controller, Post, Body, BadRequestException } from '@nestjs/common';
import { AiService } from './ai.service';
import { GenerateFrameDto } from './dto/generate-frame.dto';

@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('generate')
  async generate(@Body() dto: GenerateFrameDto) {
    if (!dto || !dto.prompt) {
      throw new BadRequestException('Property "prompt" wajib dikirim pada body request');
    }

    const result = await this.aiService.generateCloudflareAiFrame(dto);

    return result;
  }
}
