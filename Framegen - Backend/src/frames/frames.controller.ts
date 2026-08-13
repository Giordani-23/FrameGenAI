import { Controller, Get, Post, Body, Param, Delete } from '@nestjs/common';
import { FramesService } from './frames.service';
import { CreateFrameDto } from './dto/create-frame.dto';

@Controller('frames')
export class FramesController {
  constructor(private readonly framesService: FramesService) {}

  @Get()
  async findAll() {
    return await this.framesService.findAll();
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    return await this.framesService.findOne(id);
  }

  @Post()
  async create(@Body() createFrameDto: CreateFrameDto) {
    return await this.framesService.create(createFrameDto);
  }

  @Delete(':id')
  async remove(@Param('id') id: string) {
    return await this.framesService.remove(id);
  }

  @Post('generate-ai')
  async generateAi(@Body('prompt') prompt: string) {
    const defaultPrompt = prompt || 'Cyberpunk aesthetic design frame';
    const imageUrl = await this.framesService.generateAiFrame(defaultPrompt);
    return { imageUrl };
  }
}
