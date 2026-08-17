import { Injectable } from '@nestjs/common';

@Injectable()
export class PromptBuilderService {
  /**
   * Mapping preset style ke base prompt dekorasi border & background terbaik
   */
  private readonly presetBasePrompts: Record<string, string> = {
    floral:
      'soft pastel botanical floral pattern, delicate watercolor cherry blossoms, elegant wildflower vine border, gentle aesthetic tones',
    y2k:
      'Y2K nostalgia aesthetic, metallic chrome heart accents, holographic iridescent gradients, cyber glossy vector textures',
    retro:
      'retro 90s vintage poster pattern, Memphis geometric design elements, subtle film grain, nostalgic warm pastel tones',
    cyberpunk:
      'cyberpunk neon glowing line art, dark deep background, glowing vibrant cyan and magenta lights, high-tech abstract border vectors',
    minimalist:
      'minimalist elegant luxury design, subtle white marble textures, fine minimal linework, modern aesthetic',
    ghibli:
      'Studio Ghibli painterly sky background, fluffy soft clouds, gentle anime watercolor scenery, serene daylight atmosphere',
    hologlass:
      'modern glassmorphism abstract texture, iridescent frosted glass refraction panels, glowing soft rainbow pastel gradients',
    clay:
      'cute 3D claymorphism smooth matte texture, soft pastel clay elements, puffy organic decorative forms',
    darkacademia:
      'dark academia vintage antique library aesthetic, dried pressed botanicals, deep moody baroque tones with gold foil accents',
    cosmic:
      'deep space celestial galaxy starfield pattern, glowing vibrant nebula dust, deep violet and purple gradients',
    watercolor:
      'soft watercolor splash texture, flowing pastel ink wash, ethereal artistic background with subtle gold dust specks',
  };

  /**
   * Membangun prompt dekorasi border/frame untuk Cloudflare AI FLUX.1.
   * Model text-to-image murni difokuskan pada motif artistik, tekstur visual, dan warna,
   * tanpa instruksi spasial slot foto (proses pelubangan slot ditangani oleh backend Sharp).
   */
  buildPrompt(
    userDescription: string,
    stylePreset?: string,
    titleColor?: string,
  ): string {
    const presetKey = (stylePreset || '').toLowerCase().trim();
    const baseStylePrompt =
      this.presetBasePrompts[presetKey] || 'aesthetic decorative 2D art pattern';
    const colorAccents = titleColor ? `, matching color palette with ${titleColor} accents` : '';
    const userDetail = userDescription ? userDescription.trim() : '';

    const parts: string[] = [
      'High quality photobooth border frame background design',
      baseStylePrompt + colorAccents,
    ];

    if (userDetail) {
      parts.push(userDetail);
    }

    parts.push(
      'clean 2D graphic design, decorative border ornament, artistic wallpaper illustration, vibrant composition',
    );

    return parts.join(', ');
  }
}

