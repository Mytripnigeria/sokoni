import { Global, Module } from '@nestjs/common';

import { APP_CONFIG } from '../config/config.module.js';
import type { AppConfig } from '../config/config.js';
import { FieldCipher } from './field-cipher.js';

export const FIELD_CIPHER = Symbol('FIELD_CIPHER');

@Global()
@Module({
  providers: [
    {
      provide: FIELD_CIPHER,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => new FieldCipher(config.payoutEncryptionKey),
    },
  ],
  exports: [FIELD_CIPHER],
})
export class CryptoModule {}
