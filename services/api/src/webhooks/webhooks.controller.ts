import { Body, Controller, Headers, HttpCode, Post, UnauthorizedException } from '@nestjs/common';

import { Public } from '../common/public.decorator.js';
import { WebhooksService } from './webhooks.service.js';

@Controller('webhooks')
export class WebhooksController {
  constructor(private readonly webhooks: WebhooksService) {}

  /**
   * Flutterwave calls this on charge and transfer events. Requests must carry the `verif-hash` header that matches
   * FLW_WEBHOOK_SECRET. Anything else gets a 401 and is not processed.
   */
  @Public()
  @Post('flutterwave')
  @HttpCode(200)
  async flutterwave(@Headers('verif-hash') signature: string | undefined, @Body() body: unknown) {
    if (!this.webhooks.signatureValid(signature)) throw new UnauthorizedException('Invalid webhook signature');
    await this.webhooks.handleFlutterwave(body);
    return { received: true };
  }
}
