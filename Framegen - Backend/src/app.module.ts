import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { FramesModule } from './frames/frames.module';
import { AiController } from './ai/ai.controller';
import { AiService } from './ai/ai.service';
import { SlotCoordinateService } from './ai/slot-coordinate.service';
import { FrameComposerService } from './ai/frame-composer.service';
import { PromptBuilderService } from './ai/prompt-builder.service';

@Module({
  imports: [FramesModule],
  controllers: [AppController, AiController],
  providers: [
    AppService,
    AiService,
    SlotCoordinateService,
    FrameComposerService,
    PromptBuilderService,
  ],
})
export class AppModule {}
