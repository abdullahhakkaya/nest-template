import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class HttpClientService {
  constructor(private readonly configService: ConfigService) {}

  async postForm(
    url: string,
    form: Record<string, string>,
  ): Promise<{ ok: boolean; status: number; data: unknown }> {
    const retries = this.configService.get<number>('httpClient.retries', 2);
    const timeoutMs = this.configService.get<number>('httpClient.timeoutMs', 3000);

    for (let attempt = 0; attempt <= retries; attempt += 1) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: new URLSearchParams(form),
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        let data: unknown = null;
        try {
          data = await response.json();
        } catch {
          data = null;
        }

        return { ok: response.ok, status: response.status, data };
      } catch {
        if (attempt === retries) {
          return { ok: false, status: 0, data: null };
        }
      }
    }

    return { ok: false, status: 0, data: null };
  }
}
