import { Global, Module } from '@nestjs/common';
import { LineService } from './line.service';
import { EmailService } from './email.service';
import { InvoiceService } from './invoice.service';

@Global()
@Module({
  providers: [LineService, EmailService, InvoiceService],
  exports: [LineService, EmailService, InvoiceService],
})
export class IntegrationsModule {}
