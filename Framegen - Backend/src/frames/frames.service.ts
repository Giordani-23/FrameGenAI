import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { CreateFrameDto } from './dto/create-frame.dto';

@Injectable()
export class FramesService {
  constructor(private prisma: PrismaService) {}

  async findAll() {
    return await this.prisma.frame.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    return await this.prisma.frame.findUnique({
      where: { id },
    });
  }

  async create(createFrameDto: CreateFrameDto) {
    return await this.prisma.frame.create({
      data: createFrameDto,
    });
  }

  async remove(id: string) {
    return await this.prisma.frame.delete({
      where: { id },
    });
  }

  // ⚡ FUNGSI GENERATE AI FRAME (Super Cepat & Anti-404)
  async generateAiFrame(userPrompt: string): Promise<string> {
    try {
      const finalPrompt = encodeURIComponent(
        `${userPrompt}, aesthetic frame layout, empty clean center space for photo placement, border decoration, 8k resolution, highly detailed`,
      );

      // Random seed agar setiap request menghasilkan variasi gambar baru
      const randomSeed = Math.floor(Math.random() * 1000000);

      // Endpoint AI Engine (Menggunakan model FLUX secara otomatis)
      const imageUrl = `https://image.pollinations.ai/prompt/${finalPrompt}?width=600&height=800&nologo=true&seed=${randomSeed}`;

      // Download gambar dan ubah ke string Base64
      const response = await fetch(imageUrl);

      if (!response.ok) {
        throw new Error(`AI Engine error status: ${response.status}`);
      }

      const arrayBuffer = await response.arrayBuffer();
      const base64Image = Buffer.from(arrayBuffer).toString('base64');

      return `data:image/png;base64,${base64Image}`;
    } catch (error) {
      console.error('Error generate AI:', error);
      throw new InternalServerErrorException('Gagal memproses gambar AI');
    }
  }
}
