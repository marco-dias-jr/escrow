export abstract class EmailProvider {
  abstract sendEmail(input: {
    to: string;
    subject: string;
    body: string;
  }): Promise<void>;
}
