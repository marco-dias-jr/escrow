import { Injectable, Logger } from '@nestjs/common';
import { EmailProvider } from '../../domain/ports/notification.port.js';

@Injectable()
export class ConsoleEmailAdapter extends EmailProvider {
  private readonly logger = new Logger(ConsoleEmailAdapter.name);

  async sendEmail(input: {
    to: string;
    subject: string;
    body: string;
  }): Promise<void> {
    this.logger.log(`[EMAIL] To: ${input.to} | Subject: ${input.subject}`);
  }
}
